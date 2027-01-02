/**
 * INFLUNEX CORE DOMAIN TYPES
 * Strict TypeScript domain definitions covering Users, Creators, Advertisers,
 * Social Accounts, Categories, Cities, Services, Campaigns, Proposals,
 * 15-State Order Machine, Basis-Point Commission Accounting, and SEO/GEO.
 */

export type SupportedLocale = "tr" | "en";
export type FutureLocale = "tr" | "en" | "de" | "ar" | "fr" | "es";

export type UserRole = "ADVERTISER" | "CREATOR" | "ADMIN";

export type SupportedPlatform = "INSTAGRAM" | "TIKTOK" | "YOUTUBE" | "UGC";
export type FuturePlatform =
  | SupportedPlatform
  | "FACEBOOK"
  | "LINKEDIN"
  | "TWITCH"
  | "X"
  | "SNAPCHAT";

export type MetricVerificationSource =
  | "API_VERIFIED"
  | "ADMIN_VERIFIED"
  | "USER_DECLARED";

export type ProfileApprovalStatus =
  | "DRAFT"
  | "PENDING_REVIEW"
  | "APPROVED"
  | "SUSPENDED";

export type CurrencyCode = "TRY" | "USD" | "EUR";

export interface UtmAttributionData {
  utmSource?: string;
  utmMedium?: string;
  utmCampaign?: string;
  utmContent?: string;
  utmTerm?: string;
  landingPath?: string;
  referrerHost?: string;
  capturedAt: string;
}

export interface AttributionHitRecord {
  id: string;
  tenantId: "influnex";
  utmSource?: string;
  utmMedium?: string;
  utmCampaign?: string;
  utmContent?: string;
  utmTerm?: string;
  landingPath: string;
  referrerHost?: string;
  locale?: string;
  dateKey: string;
  sessionFingerprint: string;
  createdAt: string;
}

export interface VerificationBadges {
  emailVerified: boolean;
  phoneVerified: boolean;
  identityVerified: boolean;
  socialVerified: boolean;
}

export interface SocialAccountRecord {
  id: string;
  tenantId: "influnex";
  creatorId: string;
  platform: SupportedPlatform;
  handle: string;
  profileUrl: string;
  followersCount: number;
  engagementRatePercent: number;
  averageViewsCount: number;
  verificationSource: MetricVerificationSource;
  verifiedAt?: string;
  updatedAt: string;
}

export interface CreatorPortfolioItem {
  id: string;
  title: string;
  platform: SupportedPlatform;
  format: "VIDEO" | "IMAGE" | "SHORT" | "REEL";
  thumbnailUrl: string;
  contentUrl?: string;
  brandCategorySlug: string;
  durationSeconds?: number;
}

export interface CreatorServiceRecord {
  id: string;
  tenantId: "influnex";
  creatorId: string;
  creatorUsername: string;
  titleTr: string;
  titleEn: string;
  serviceTypeSlug: string;
  platform: SupportedPlatform;
  descriptionTr: string;
  descriptionEn: string;
  /** Integer minor units (kuruş): e.g., 5000 TL = 500000 */
  priceMinorUnits: number;
  currency: CurrencyCode;
  deliveryDays: number;
  revisionCount: number;
  videoDurationSeconds?: number;
  postRetentionDays: number;
  usageRightsTr: string;
  usageRightsEn: string;
  paidAdsReuseAllowed: boolean;
  usageDurationDays: number;
  exclusivityTermsTr: string;
  isUgcService: boolean;
  isActive: boolean;
  updatedAt: string;
}

export interface CreatorCustomLink {
  id: string;
  label: string;
  url: string;
}

export type DigitalCardThemeKey =
  | "slate"
  | "emerald"
  | "royal"
  | "amber"
  | "light";

export type CreatorSocialLinks = Partial<
  Record<
    "INSTAGRAM" | "TIKTOK" | "YOUTUBE" | "X" | "LINKEDIN" | "WEBSITE",
    string
  >
>;

export interface PublicCreatorProfile {
  id: string;
  tenantId: "influnex";
  username: string;
  previousUsernames: string[];
  displayName: string;
  socialProfileUrl?: string;
  socialLinks?: CreatorSocialLinks;
  customLinks?: CreatorCustomLink[];
  cardTheme?: DigitalCardThemeKey;
  isInfluencerLeader?: boolean;
  leaderTitleTr?: string;
  leaderTitleEn?: string;
  headlineTr: string;
  headlineEn: string;
  bioTr: string;
  bioEn: string;
  avatarUrl: string;
  coverUrl: string;
  countryCode: string;
  citySlug: string;
  cityNameTr: string;
  spokenLanguages: string[];
  categorySlugs: string[];
  platforms: SupportedPlatform[];
  primaryPlatform: SupportedPlatform;
  totalFollowers: number;
  averageEngagementRate: number;
  averageViews: number;
  metricVerificationSource: MetricVerificationSource;
  audienceSummaryTr: string;
  audienceSummaryEn: string;
  startingPriceMinorUnits: number;
  currency: CurrencyCode;
  averageDeliveryDays: number;
  completedOrdersCount: number;
  verifiedReviewCount: number;
  averageRating: number | null;
  offersUgc: boolean;
  verificationBadges: VerificationBadges;
  status: ProfileApprovalStatus;
  qualityScore: number;
  portfolio: CreatorPortfolioItem[];
  updatedAt: string;
}

export interface PrivateCreatorProfile {
  creatorId: string;
  tenantId: "influnex";
  legalFullName: string;
  birthYear: number;
  isAdultConfirmed: boolean;
  nationalIdMasked: string;
  phone: string;
  privateEmail: string;
  iban: string;
  bankName: string;
  bankAccountHolder: string;
  taxStatus: "INDIVIDUAL_WITHHOLDING" | "COMPANY_INVOICE";
  taxOffice?: string;
  taxNumber?: string;
  /** Admin-only custom platform commission override in basis points (0..1500). Null/absent uses default 1500 (15%). */
  commissionBpsOverride?: number | null;
  updatedAt: string;
}

export interface CategoryRecord {
  id: string;
  tenantId: "influnex";
  slugTr: string;
  slugEn: string;
  nameTr: string;
  nameEn: string;
  descriptionTr: string;
  descriptionEn: string;
  seoTitleTr: string;
  seoTitleEn: string;
  seoDescriptionTr: string;
  seoDescriptionEn: string;
  iconName: string;
  isActive: boolean;
}

export interface CityRecord {
  id: string;
  tenantId: "influnex";
  plateCode: number;
  slug: string;
  nameTr: string;
  nameEn: string;
  countryCode: "TR";
  regionTr: string;
  descriptionTr: string;
  descriptionEn: string;
}

export const CAMPAIGN_TYPES = [
  "PAID",
  "UGC",
  "HYBRID",
  "PRODUCT",
  "AFFILIATE",
  "EXPERIENCE",
] as const;

export type CampaignType = (typeof CAMPAIGN_TYPES)[number];

export const CAMPAIGN_TYPE_LABELS: Record<
  CampaignType,
  { tr: string; en: string; hintTr: string; hintEn: string }
> = {
  PAID: {
    tr: "Ücretli Sponsorluk",
    en: "Paid Sponsorship",
    hintTr: "Üretici kanalında paylaşım + belirlenen sabit ücret",
    hintEn: "Creator channel post + fixed fee",
  },
  UGC: {
    tr: "UGC (Marka Reklam Videosu)",
    en: "UGC Ad Video",
    hintTr: "Üretici kendi hesabında paylaşmaz; ham/montajlı video markaya teslim edilir",
    hintEn: "Delivered to brand for paid ads / organic without creator post",
  },
  HYBRID: {
    tr: "Hibrit (Ürün + Ücret)",
    en: "Hybrid (Product + Fee)",
    hintTr: "Ürün gönderimi ve nakit iş birliği ücreti bir arada",
    hintEn: "Product gifting plus cash fee",
  },
  PRODUCT: {
    tr: "PR / Ürün Karşılığı",
    en: "PR Gifting / Barter",
    hintTr: "Ücretsiz ürün/set karşılığı paylaşım veya değerlendirme",
    hintEn: "Product/kit gifting collaboration",
  },
  AFFILIATE: {
    tr: "Satış Ortaklığı (Affiliate)",
    en: "Affiliate Commission",
    hintTr: "Garantili taban bütçe + satış başına yüzdelik komisyon",
    hintEn: "Base fee plus per-sale affiliate percentage",
  },
  EXPERIENCE: {
    tr: "Deneyim / Mekan Daveti",
    en: "Experience / Hospitality",
    hintTr: "Otel, restoran, etkinlik veya deneyim ağırlaması karşılığı içerik",
    hintEn: "Hosted stay, venue, or live event experience",
  },
};

export type CampaignFundingModel =
  | "PREPAID"
  | "POSTPAID_PER_ORDER"
  | "NON_CASH_BARTER";

export type CampaignDistributionMode = "MANUAL_PROPOSALS" | "FOLLOWER_POOL";

export type CampaignFundingStatus =
  | "PAYMENT_PENDING"
  | "PAYMENT_REVIEW"
  | "FUNDED"
  | "CLOSED_REFUND_PENDING"
  | "CLOSED_SETTLED"
  | "CANCELLED";

export type OrderFundingSource =
  | "DIRECT_ORDER_TRANSFER"
  | "CAMPAIGN_PREPAID_BUDGET";

export interface CampaignRecord {
  id: string;
  tenantId: "influnex";
  campaignCode?: string;
  advertiserId: string;
  campaignType?: CampaignType;
  distributionMode?: CampaignDistributionMode;
  /** Fixed gross bonus per participant shooting UGC inside FOLLOWER_POOL (kuruş). */
  poolUgcAddonMinorUnits?: number;
  /** Maximum percentage (15-100) of the reach pool any single creator may receive. */
  poolMaxCreatorSharePercent?: number;
  productDetails?: string;
  affiliateCommissionPercent?: number;
  title: string;
  brandName: string;
  brandWebsite?: string;
  description: string;
  productOrService: string;
  targetCountryCode: string;
  targetCitySlug?: string;
  targetAudience: string;
  requestedPlatforms: SupportedPlatform[];
  requestedContentType: string;
  categorySlug: string;
  /** Integer minor units (kuruş) */
  budgetMinorUnits: number;
  fundingModel?: CampaignFundingModel;
  fundingStatus?: CampaignFundingStatus;
  /** Verified gross incoming bank funds in minor units (kuruş) */
  fundedAmountMinorUnits?: number;
  /** Sum of accepted sub-orders currently allocated from the prepaid budget */
  allocatedAmountMinorUnits?: number;
  /** Remaining allocatable budget (`fundedAmountMinorUnits - allocatedAmountMinorUnits`) */
  remainingAmountMinorUnits?: number;
  /** Unspent budget refunded back to advertiser's source IBAN */
  refundedAmountMinorUnits?: number;
  fundingBankTransactionRef?: string;
  fundingReceiptFilePath?: string;
  fundingSenderIban?: string;
  fundingSenderName?: string;
  fundingRejectedReason?: string;
  fundingApprovedAt?: string;
  refundBankTransactionRef?: string;
  refundedAt?: string;
  currency: CurrencyCode;
  minFollowers: number;
  maxFollowers?: number;
  deliveryDeadline: string;
  applicationDeadline: string;
  requiresProductSampleShipping: boolean;
  usageRights: string;
  brandRules: string;
  status: "OPEN" | "IN_REVIEW" | "CLOSED";
  proposalsCount: number;
  firmanexCompanyId?: string;
  attribution?: UtmAttributionData;
  createdAt: string;
  updatedAt?: string;
}

export interface ProposalRecord {
  id: string;
  tenantId: "influnex";
  campaignId: string;
  advertiserId: string;
  creatorId: string;
  creatorUsername: string;
  creatorDisplayName: string;
  priceMinorUnits: number;
  currency: CurrencyCode;
  deliveryDays: number;
  pitchMessage: string;
  status: "PENDING" | "ACCEPTED" | "REJECTED";
  createdAt: string;
}

export const ORDER_STATUSES = [
  "PAYMENT_PENDING",
  "PAYMENT_REVIEW",
  "PAID",
  "IN_PROGRESS",
  "CONTENT_SUBMITTED",
  "REVISION_REQUESTED",
  "CONTENT_APPROVED",
  "PUBLISHED",
  "COMPLETED",
  "PAYOUT_PENDING",
  "PAYOUT_COMPLETED",
  "CANCELLED",
  "DISPUTED",
  "REFUND_PENDING",
  "REFUNDED",
] as const;

export type OrderStatus = (typeof ORDER_STATUSES)[number];

export interface OrderSnapshot {
  serviceId: string;
  serviceTitle: string;
  platform: SupportedPlatform;
  grossAmountMinorUnits: number;
  commissionBps: number;
  creatorPayoutBps: number;
  platformCommissionMinorUnits: number;
  creatorNetPayoutMinorUnits: number;
  currency: CurrencyCode;
  deliveryDays: number;
  maxRevisions: number;
  usageRights: string;
  paidAdsReuseAllowed: boolean;
  requiresSponsorDisclosure: boolean;
  acceptedTermsVersion: string;
  capturedAt: string;
}

export interface OrderRecord {
  id: string;
  orderCode: string;
  tenantId: "influnex";
  sourceType: "DIRECT_SERVICE" | "CAMPAIGN_PROPOSAL" | "BRAND_OFFER";
  fundingSource?: OrderFundingSource;
  fundedFromCampaignCode?: string;
  campaignId?: string;
  proposalId?: string;
  brandOfferId?: string;
  advertiserId: string;
  advertiserBrandName: string;
  creatorId: string;
  creatorUsername: string;
  status: OrderStatus;
  snapshot: OrderSnapshot;
  revisionsUsed: number;
  lastRevisionReason?: string;
  submittedContentUrl?: string;
  submittedContentNotes?: string;
  publishedPostUrl?: string;
  sponsorDisclosureTagVerified: boolean;
  receiptFilePath?: string;
  bankTransactionRef?: string;
  payoutTransactionRef?: string;
  disputeReason?: string;
  attribution?: UtmAttributionData;
  createdAt: string;
  updatedAt: string;
}

export interface OrderEventRecord {
  id: string;
  tenantId: "influnex";
  orderId: string;
  orderCode: string;
  advertiserId: string;
  creatorId: string;
  actorId: string;
  actorRole: UserRole | "SYSTEM";
  previousStatus: OrderStatus | null;
  newStatus: OrderStatus;
  reason: string;
  referenceFileUrl?: string;
  bankReferenceId?: string;
  createdAt: string;
}

export interface FinancialLedgerEntry {
  id: string;
  tenantId: "influnex";
  orderId: string;
  orderCode: string;
  campaignId?: string;
  campaignCode?: string;
  entryType:
    | "PAYMENT_COLLECTED"
    | "CAMPAIGN_BUDGET_COLLECTED"
    | "CAMPAIGN_ALLOCATION_RELEASED"
    | "CAMPAIGN_BUDGET_REFUNDED"
    | "COMMISSION_RECOGNIZED"
    | "CREATOR_PAYOUT_ACCRUED"
    | "CREATOR_PAYOUT_SETTLED"
    | "REFUND_ISSUED"
    | "REVERSAL_ADJUSTMENT";
  amountMinorUnits: number;
  currency: CurrencyCode;
  direction: "CREDIT" | "DEBIT";
  bankReferenceId?: string;
  idempotencyKey: string;
  notes: string;
  createdBy: string;
  createdAt: string;
}

export type BrandOfferStatus =
  | "PENDING_ADMIN_REVIEW"
  | "PENDING_CREATOR_APPROVAL"
  | "REJECTED_BY_ADMIN"
  | "REJECTED_BY_CREATOR"
  | "ACCEPTED_AWAITING_PAYMENT"
  | "CANCELLED";

export interface BrandOfferRecord {
  id: string;
  tenantId: "influnex";
  offerCode: string;
  advertiserId: string;
  advertiserBrandName: string;
  creatorId: string;
  creatorUsername: string;
  creatorDisplayName: string;
  categorySlug: string;
  categoryNameTr: string;
  /** Snapshot of configured category floor price in kuruş (0 if unset) */
  categoryFloorMinorUnits: number;
  serviceId?: string;
  serviceTitle: string;
  platform: SupportedPlatform;
  proposedPriceMinorUnits: number;
  agreedPriceMinorUnits?: number;
  currency: CurrencyCode;
  deliveryDays: number;
  brief: string;
  sourceChannel?: "MARKETPLACE" | "CREATOR_INVITE";
  status: BrandOfferStatus;
  adminNote?: string;
  adminReviewedBy?: string;
  adminReviewedAt?: string;
  creatorNote?: string;
  creatorRespondedAt?: string;
  orderId?: string;
  orderCode?: string;
  attribution?: UtmAttributionData;
  createdAt: string;
  updatedAt: string;
}
