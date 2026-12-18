import {
  INITIAL_CATEGORIES,
  INITIAL_CITIES,
} from "@/lib/data/catalog";
import { calculateCommissionBreakdown } from "@/lib/finance/commission";
import {
  CAMPAIGN_TYPES,
  type CampaignDistributionMode,
  type CampaignFundingModel,
  type CampaignFundingStatus,
  type CampaignType,
  type OrderFundingSource,
  type OrderStatus,
  type UserRole,
} from "@/lib/types/domain";

export type WorkspaceRole = UserRole;

export interface RoleDashboardProps {
  locale: string;
  role: WorkspaceRole;
}

export interface RealCreatorServiceItem {
  id: string;
  title: string;
  creatorName: string;
  creatorHandle: string;
  platform: "INSTAGRAM" | "TIKTOK" | "YOUTUBE" | "UGC";
  priceTl: number;
  deliveryDays: number;
  revisions: number;
  usageScope: string;
}

export interface RealCreatorItem {
  id: string;
  name: string;
  handle: string;
  username: string;
  city: string;
  category: string;
  categorySlugs?: string[];
  platform: "INSTAGRAM" | "TIKTOK" | "YOUTUBE" | "UGC";
  platforms?: ("INSTAGRAM" | "TIKTOK" | "YOUTUBE" | "UGC")[];
  followers: number;
  erPercent: number;
  isLeader: boolean;
  socialVerified?: boolean;
  email: string;
  phone?: string;
  socialUrl: string;
  socialLinks?: {
    INSTAGRAM?: string;
    TIKTOK?: string;
    YOUTUBE?: string;
  };
  status: "APPROVED" | "PENDING_REVIEW" | "DRAFT" | "SUSPENDED";
}

export interface RealLedgerOrder {
  id?: string;
  orderCode: string;
  advertiserId?: string;
  creatorId?: string;
  brandName: string;
  creatorName: string;
  serviceTitle: string;
  grossTl: number;
  bankTransactionRef: string;
  payoutTransactionRef?: string;
  fundingSource?: OrderFundingSource;
  fundedFromCampaignCode?: string;
  state:
    | "PAYMENT_PENDING"
    | "PAYMENT_REVIEW"
    | "PAID"
    | "COMPLETED"
    | "PAYOUT_COMPLETED"
    | "CANCELLED"
    | "REFUNDED";
  rawStatus?: OrderStatus;
  /** True for orders driven by the order workflow, false for entries an admin recorded by hand. */
  isWorkflowOrder?: boolean;
  revisionsUsed?: number;
  maxRevisions?: number;
  lastRevisionReason?: string;
  submittedContentUrl?: string;
  submittedContentNotes?: string;
  publishedPostUrl?: string;
  disputeReason?: string;
  adDisclosureVerified: boolean;
  publishUrl?: string;
  createdAt: string;
  updatedAt?: string;
}

export interface RealProposalItem {
  id: string;
  campaignId: string;
  advertiserId?: string;
  creatorId: string;
  creatorUsername: string;
  creatorDisplayName: string;
  priceTl: number;
  allocatedTl?: number;
  deliveryDays: number;
  pitchMessage: string;
  status: "PENDING" | "ACCEPTED" | "REJECTED";
  createdAt: string;
}

export interface RealCampaignItem {
  id: string;
  campaignCode?: string;
  brandName: string;
  title: string;
  campaignType?: CampaignType;
  distributionMode?: CampaignDistributionMode;
  poolUgcAddonTl?: number;
  poolMaxCreatorSharePercent?: number;
  fundingModel?: CampaignFundingModel;
  fundingStatus?: CampaignFundingStatus;
  fundedTl?: number;
  allocatedTl?: number;
  remainingTl?: number;
  refundedTl?: number;
  fundingBankTransactionRef?: string;
  fundingSenderIban?: string;
  fundingSenderName?: string;
  fundingRejectedReason?: string;
  refundBankTransactionRef?: string;
  productDetails?: string;
  affiliateCommissionPercent?: number;
  city: string;
  category: string;
  categorySlugs?: string[];
  platform: "INSTAGRAM" | "TIKTOK" | "YOUTUBE" | "UGC";
  budgetTl: number;
  proposalCount: number;
  status: "OPEN" | "IN_REVIEW" | "CLOSED";
  createdAt: string;
}

export interface CreatorPayoutSummary {
  iban: string;
  formattedIban: string;
  bankName: string;
  bankAccountHolder: string;
  taxStatus: "INDIVIDUAL_WITHHOLDING" | "COMPANY_INVOICE";
  taxOffice: string;
  taxNumber: string;
  updatedAt?: string;
}

export interface BankTransferDetailsInfo {
  liveEnabled: boolean;
  configured: boolean;
  legalTitle: string;
  bankName: string;
  iban: string;
  formattedIban: string;
  supportPhone: string;
  supportWhatsappUrl: string;
  supportEmail: string;
  reasonTr?: string;
}

export interface RegisteredMemberItem {
  uid: string;
  displayName: string;
  email: string;
  phone: string;
  role: "ADMIN" | "CREATOR" | "ADVERTISER";
  citySlug: string;
  primaryCategory: string;
  creatorMode: string;
  socialHandle: string;
  createdAt: string;
}

export interface AdvertiserProfileSummary {
  brandName?: string;
  companyName?: string;
  website?: string;
  privateEmail?: string;
  phone?: string;
  updatedAt?: string;
}

export interface AdminLedgerEntryItem {
  id: string;
  orderId?: string;
  orderCode?: string;
  campaignId?: string;
  campaignCode?: string;
  entryType: string;
  amountMinorUnits: number;
  currency?: string;
  direction: "CREDIT" | "DEBIT";
  bankReferenceId?: string;
  notes?: string;
  createdBy?: string;
  createdAt: string;
}

export interface AdminOrderEventItem {
  id: string;
  orderId: string;
  orderCode?: string;
  advertiserId?: string;
  creatorId?: string;
  actorId?: string;
  actorRole?: string;
  previousStatus?: string | null;
  newStatus: string;
  reason?: string;
  referenceFileUrl?: string;
  bankReferenceId?: string;
  createdAt: string;
}

export interface AdminAuditLogItem {
  id: string;
  endpoint?: string;
  action: string;
  actorUid?: string;
  actorRole?: string;
  ipKey?: string;
  metadata?: Record<string, unknown>;
  createdAt: string;
}

export const VERIFIED_REAL_CREATORS: RealCreatorItem[] = [
  {
    id: "cr_adana_guzellik_guldkoc",
    name: "Gül Koç",
    handle: "@guldkoc",
    username: "guldkoc",
    city: "Adana",
    category: "Güzellik & Kozmetik",
    platform: "INSTAGRAM",
    platforms: ["INSTAGRAM", "TIKTOK", "UGC"],
    followers: 10398,
    erPercent: 5.8,
    isLeader: true,
    email: "",
    socialUrl: "https://www.instagram.com/guldkoc/",
    socialLinks: {
      INSTAGRAM: "https://www.instagram.com/guldkoc/",
      TIKTOK: "https://www.tiktok.com/@guldkoc",
    },
    status: "APPROVED",
  },
];

export const VERIFIED_REAL_SERVICES: RealCreatorServiceItem[] = [
  {
    id: "srv_guldkoc_reels",
    title: "Instagram Reels Güzellik, Kombin & Yaşam Tarzı Tanıtımı",
    creatorName: "Gül Koç",
    creatorHandle: "@guldkoc",
    platform: "INSTAGRAM",
    priceTl: 3500,
    deliveryDays: 3,
    revisions: 2,
    usageScope: "Organik sosyal medya hesaplarında 1 yıl paylaşım hakkı",
  },
  {
    id: "srv_guldkoc_story",
    title: "3 Kare Instagram Story + Ürün Linki & Etiket Paylaşımı",
    creatorName: "Gül Koç",
    creatorHandle: "@guldkoc",
    platform: "INSTAGRAM",
    priceTl: 2000,
    deliveryDays: 2,
    revisions: 1,
    usageScope: "24 saat Story yayını + Öne Çıkanlar opsiyonu",
  },
  {
    id: "srv_guldkoc_ugc",
    title: "UGC Güzellik & Moda Ürün Deneyim Videosu (9:16 Dikey Kreatif)",
    creatorName: "Gül Koç",
    creatorHandle: "@guldkoc",
    platform: "UGC",
    priceTl: 2500,
    deliveryDays: 3,
    revisions: 2,
    usageScope: "Organik ve Meta/TikTok ücretli reklamlarında 180 gün kullanım",
  },
];

export function safeCommissionBreakdown(amountMinorUnits: number) {
  if (!Number.isFinite(amountMinorUnits) || amountMinorUnits <= 0) {
    return {
      grossAmountMinorUnits: 0,
      platformCommissionMinorUnits: 0,
      creatorNetPayoutMinorUnits: 0,
    };
  }
  return calculateCommissionBreakdown(Math.round(amountMinorUnits), "TRY");
}

export function normalizeRemoteOrders(
  docs: (Partial<RealLedgerOrder> & {
    status?: string;
    advertiserId?: string;
    creatorId?: string;
    advertiserBrandName?: string;
    creatorUsername?: string;
    payoutTransactionRef?: string;
    publishedPostUrl?: string;
    submittedContentUrl?: string;
    submittedContentNotes?: string;
    lastRevisionReason?: string;
    sponsorDisclosureConfirmed?: boolean;
    sponsorDisclosureTagVerified?: boolean;
    revisionsUsed?: number;
    maxRevisions?: number;
    disputeReason?: string;
    updatedAt?: string;
    snapshot?: {
      serviceTitle?: string;
      grossAmountMinorUnits?: number;
      maxRevisions?: number;
    };
  })[],
  options: { includeClosed?: boolean } = {}
): RealLedgerOrder[] {
  const byCode = new Map<string, RealLedgerOrder>();
  for (const data of docs) {
    const orderCode = data.orderCode;
    const brandName = data.brandName || data.advertiserBrandName;
    if (!orderCode || !brandName) continue;

    const grossTl = Number(
      data.grossTl ||
        (data.snapshot?.grossAmountMinorUnits
          ? Math.round(data.snapshot.grossAmountMinorUnits / 100)
          : 0)
    );
    const effectiveRaw = String(data.status || data.state || "PAYMENT_PENDING");
    // A withdrawn or refunded order is closed; hide from standard buyer/seller lists unless Admin requested full visibility.
    if (
      !options.includeClosed &&
      (effectiveRaw === "CANCELLED" || effectiveRaw === "REFUNDED")
    ) {
      continue;
    }
    const normalizedState: RealLedgerOrder["state"] =
      effectiveRaw === "CANCELLED"
        ? "CANCELLED"
        : effectiveRaw === "REFUNDED"
          ? "REFUNDED"
          : effectiveRaw === "PAYOUT_COMPLETED"
            ? "PAYOUT_COMPLETED"
            : effectiveRaw === "COMPLETED" || effectiveRaw === "PAYOUT_PENDING"
              ? "COMPLETED"
              : effectiveRaw === "PAID" ||
                  effectiveRaw === "IN_PROGRESS" ||
                  effectiveRaw === "CONTENT_SUBMITTED" ||
                  effectiveRaw === "REVISION_REQUESTED" ||
                  effectiveRaw === "CONTENT_APPROVED" ||
                  effectiveRaw === "PUBLISHED" ||
                  effectiveRaw === "DISPUTED" ||
                  effectiveRaw === "REFUND_PENDING"
                ? "PAID"
                : effectiveRaw === "PAYMENT_REVIEW"
                  ? "PAYMENT_REVIEW"
                  : "PAYMENT_PENDING";

    byCode.set(orderCode, {
      id: data.id,
      orderCode,
      advertiserId: data.advertiserId,
      creatorId: data.creatorId,
      isWorkflowOrder: Boolean(
        data.snapshot && data.advertiserId && data.creatorId
      ),
      brandName,
      creatorName:
        data.creatorName ||
        (data.creatorUsername ? `@${data.creatorUsername}` : "İçerik Üreticisi"),
      serviceTitle:
        data.serviceTitle || data.snapshot?.serviceTitle || "Hizmet Paketi",
      grossTl,
      bankTransactionRef: data.bankTransactionRef || "",
      payoutTransactionRef: data.payoutTransactionRef,
      fundingSource: data.fundingSource,
      fundedFromCampaignCode: data.fundedFromCampaignCode,
      state: normalizedState,
      rawStatus: effectiveRaw as OrderStatus,
      revisionsUsed: Number(data.revisionsUsed ?? 0),
      maxRevisions: Number(data.maxRevisions ?? data.snapshot?.maxRevisions ?? 2),
      lastRevisionReason: data.lastRevisionReason,
      submittedContentUrl: data.submittedContentUrl,
      submittedContentNotes: data.submittedContentNotes,
      publishedPostUrl: data.publishedPostUrl,
      disputeReason: data.disputeReason,
      adDisclosureVerified: Boolean(
        data.adDisclosureVerified ??
          data.sponsorDisclosureTagVerified ??
          data.sponsorDisclosureConfirmed
      ),
      publishUrl:
        data.publishUrl || data.publishedPostUrl || data.submittedContentUrl,
      createdAt: formatOrderCreatedAt(data.createdAt || ""),
      updatedAt: data.updatedAt ? formatOrderCreatedAt(data.updatedAt) : undefined,
    });
  }
  return Array.from(byCode.values());
}

/** Server-written orders carry an ISO timestamp; show it the way hand-entered dates look. */
function formatOrderCreatedAt(value: string): string {
  if (!/^\d{4}-\d{2}-\d{2}T/.test(value)) return value;
  const parsed = new Date(value);
  if (Number.isNaN(parsed.getTime())) return value;
  return parsed.toLocaleDateString("tr-TR", {
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
}

export function normalizeRemoteCampaigns(
  docs: (Partial<RealCampaignItem> & {
    budgetMinorUnits?: number;
    fundedAmountMinorUnits?: number;
    allocatedAmountMinorUnits?: number;
    remainingAmountMinorUnits?: number;
    refundedAmountMinorUnits?: number;
    poolUgcAddonMinorUnits?: number;
    poolMaxCreatorSharePercent?: number;
    distributionMode?: string;
    categorySlug?: string;
    requestedPlatforms?: string[];
    proposalsCount?: number;
    campaignType?: string;
    fundingModel?: string;
    fundingStatus?: string;
    productDetails?: string;
    affiliateCommissionPercent?: number;
  })[]
): RealCampaignItem[] {
  return docs
    .filter((d) => d.id && d.title)
    .map((data) => {
      const catMatch = INITIAL_CATEGORIES.find(
        (c) => c.slugTr === data.categorySlug
      );
      const budgetTl = Number(
        data.budgetTl ||
          (data.budgetMinorUnits
            ? Math.round(data.budgetMinorUnits / 100)
            : 0)
      );
      const platform = (data.platform ||
        data.requestedPlatforms?.[0] ||
        "INSTAGRAM") as RealCampaignItem["platform"];
      const rawType = String(data.campaignType || "PAID").toUpperCase();
      const campaignType: CampaignType = CAMPAIGN_TYPES.includes(
        rawType as CampaignType
      )
        ? (rawType as CampaignType)
        : "PAID";
      const fundingModel =
        data.fundingModel === "PREPAID" ||
        data.fundingModel === "POSTPAID_PER_ORDER" ||
        data.fundingModel === "NON_CASH_BARTER"
          ? data.fundingModel
          : undefined;
      const fundingStatus =
        data.fundingStatus === "PAYMENT_PENDING" ||
        data.fundingStatus === "PAYMENT_REVIEW" ||
        data.fundingStatus === "FUNDED" ||
        data.fundingStatus === "CLOSED_REFUND_PENDING" ||
        data.fundingStatus === "CLOSED_SETTLED" ||
        data.fundingStatus === "CANCELLED"
          ? data.fundingStatus
          : undefined;
      const distributionMode: CampaignDistributionMode | undefined =
        data.distributionMode === "FOLLOWER_POOL"
          ? "FOLLOWER_POOL"
          : data.distributionMode === "MANUAL_PROPOSALS"
            ? "MANUAL_PROPOSALS"
            : undefined;
      return {
        id: data.id!,
        ...(data.campaignCode ? { campaignCode: data.campaignCode } : {}),
        brandName: data.brandName || "",
        title: data.title!,
        campaignType,
        ...(distributionMode ? { distributionMode } : {}),
        ...(typeof data.poolUgcAddonMinorUnits === "number"
          ? { poolUgcAddonTl: Math.round(data.poolUgcAddonMinorUnits / 100) }
          : typeof data.poolUgcAddonTl === "number"
            ? { poolUgcAddonTl: data.poolUgcAddonTl }
            : {}),
        ...(typeof data.poolMaxCreatorSharePercent === "number"
          ? { poolMaxCreatorSharePercent: data.poolMaxCreatorSharePercent }
          : {}),
        ...(fundingModel ? { fundingModel } : {}),
        ...(fundingStatus ? { fundingStatus } : {}),
        ...(typeof data.fundedAmountMinorUnits === "number"
          ? { fundedTl: Math.round(data.fundedAmountMinorUnits / 100) }
          : typeof data.fundedTl === "number"
            ? { fundedTl: data.fundedTl }
            : {}),
        ...(typeof data.allocatedAmountMinorUnits === "number"
          ? { allocatedTl: Math.round(data.allocatedAmountMinorUnits / 100) }
          : typeof data.allocatedTl === "number"
            ? { allocatedTl: data.allocatedTl }
            : {}),
        ...(typeof data.remainingAmountMinorUnits === "number"
          ? { remainingTl: Math.round(data.remainingAmountMinorUnits / 100) }
          : typeof data.remainingTl === "number"
            ? { remainingTl: data.remainingTl }
            : {}),
        ...(typeof data.refundedAmountMinorUnits === "number"
          ? { refundedTl: Math.round(data.refundedAmountMinorUnits / 100) }
          : typeof data.refundedTl === "number"
            ? { refundedTl: data.refundedTl }
            : {}),
        ...(data.fundingBankTransactionRef
          ? { fundingBankTransactionRef: data.fundingBankTransactionRef }
          : {}),
        ...(data.fundingSenderIban
          ? { fundingSenderIban: data.fundingSenderIban }
          : {}),
        ...(data.fundingSenderName
          ? { fundingSenderName: data.fundingSenderName }
          : {}),
        ...(data.fundingRejectedReason
          ? { fundingRejectedReason: data.fundingRejectedReason }
          : {}),
        ...(data.refundBankTransactionRef
          ? { refundBankTransactionRef: data.refundBankTransactionRef }
          : {}),
        productDetails:
          typeof data.productDetails === "string" && data.productDetails.trim()
            ? data.productDetails.trim()
            : undefined,
        affiliateCommissionPercent:
          typeof data.affiliateCommissionPercent === "number"
            ? data.affiliateCommissionPercent
            : undefined,
        city: data.city || "Adana",
        category: data.category || catMatch?.nameTr || "Güzellik & Kozmetik",
        platform,
        budgetTl,
        proposalCount: Number(data.proposalCount ?? data.proposalsCount ?? 0),
        status:
          data.status === "OPEN"
            ? "OPEN"
            : data.status === "IN_REVIEW"
              ? "IN_REVIEW"
              : "CLOSED",
        createdAt: data.createdAt || "",
      };
    });
}

export function mergeRemoteCreators(
  docs: (Partial<RealCreatorItem> & {
    displayName?: string;
    cityNameTr?: string;
    primaryPlatform?: string;
    platforms?: string[];
    totalFollowers?: number;
    averageEngagementRate?: number;
    isInfluencerLeader?: boolean;
    verificationBadges?: { socialVerified?: boolean };
    socialProfileUrl?: string;
    socialLinks?: Record<string, string>;
    categorySlugs?: string[];
  })[],
  privateEmails: Record<string, string> = {},
  privatePhones: Record<string, string> = {}
): RealCreatorItem[] {
  const merged: RealCreatorItem[] = [];

  for (const data of docs) {
    const resolvedName = data.name || data.displayName;
    if (!data.id || !resolvedName) continue;

    const normUsername = String(data.username || data.id)
      .trim()
      .toLowerCase()
      .replace(/^@/, "");
    const existingIndex = merged.findIndex(
      (existing) =>
        existing.id === data.id ||
        (normUsername && existing.username.toLowerCase() === normUsername)
    );
    const existing = existingIndex >= 0 ? merged[existingIndex] : undefined;

    const firstCatSlug = data.categorySlugs?.[0];
    const catLabel =
      INITIAL_CATEGORIES.find((c) => c.slugTr === firstCatSlug)?.nameTr ||
      data.category ||
      existing?.category ||
      "";

    const rawStatus = String(data.status || "DRAFT");
    const safeStatus: RealCreatorItem["status"] =
      rawStatus === "APPROVED" ||
      rawStatus === "PENDING_REVIEW" ||
      rawStatus === "SUSPENDED"
        ? rawStatus
        : "DRAFT";

    const mergedItem: RealCreatorItem = {
      id: data.id,
      name: resolvedName,
      handle: data.handle || `@${normUsername || "creator"}`,
      username: normUsername || data.id,
      city: data.city || data.cityNameTr || existing?.city || "",
      category: catLabel,
      ...(Array.isArray(data.categorySlugs) && data.categorySlugs.length > 0
        ? { categorySlugs: data.categorySlugs.map(String) }
        : existing?.categorySlugs
          ? { categorySlugs: existing.categorySlugs }
          : {}),
      platform: (data.platform ||
        data.primaryPlatform ||
        existing?.platform ||
        "INSTAGRAM") as RealCreatorItem["platform"],
      ...(Array.isArray(data.platforms) && data.platforms.length > 0
        ? {
            platforms: data.platforms as RealCreatorItem["platforms"],
          }
        : existing?.platforms
          ? { platforms: existing.platforms }
          : {}),
      followers: Number(data.followers ?? data.totalFollowers ?? existing?.followers ?? 0),
      erPercent: Number(
        data.erPercent ?? data.averageEngagementRate ?? existing?.erPercent ?? 0
      ),
      isLeader: Boolean(
        data.isLeader ?? data.isInfluencerLeader ?? existing?.isLeader
      ),
      socialVerified: Boolean(
        data.socialVerified ??
          data.verificationBadges?.socialVerified ??
          existing?.socialVerified
      ),
      email: privateEmails[data.id] || existing?.email || "",
      phone: privatePhones[data.id] || existing?.phone || "",
      socialUrl: data.socialUrl || data.socialProfileUrl || existing?.socialUrl || "",
      ...(data.socialLinks || existing?.socialLinks
        ? { socialLinks: data.socialLinks || existing?.socialLinks }
        : {}),
      status: safeStatus,
    };

    if (existingIndex >= 0) {
      merged[existingIndex] = mergedItem;
    } else {
      merged.push(mergedItem);
    }
  }
  return merged;
}

export function mergeRemoteServices(
  docs: (Partial<RealCreatorServiceItem> & {
    titleTr?: string;
    creatorUsername?: string;
    revisionCount?: number;
    usageRightsTr?: string;
    priceMinorUnits?: number;
  })[]
): RealCreatorServiceItem[] {
  const merged: RealCreatorServiceItem[] = [];
  for (const data of docs) {
    const resolvedTitle = data.title || data.titleTr;
    if (
      data.id &&
      resolvedTitle &&
      !merged.some((existing) => existing.id === data.id)
    ) {
      merged.push({
        id: data.id,
        title: resolvedTitle,
        creatorName: data.creatorName || data.creatorUsername || "",
        creatorHandle:
          data.creatorHandle ||
          (data.creatorUsername ? `@${data.creatorUsername}` : ""),
        platform: (data.platform ||
          "INSTAGRAM") as RealCreatorServiceItem["platform"],
        priceTl: Number(
          data.priceTl ||
            (data.priceMinorUnits ? Math.round(data.priceMinorUnits / 100) : 0)
        ),
        deliveryDays: Number(data.deliveryDays || 3),
        revisions: Number(data.revisions ?? data.revisionCount ?? 1),
        usageScope: data.usageScope || data.usageRightsTr || "",
      });
    }
  }
  return merged;
}

export function buildInviteGmailUrl(creator: RealCreatorItem): string {
  const subject =
    "InfluNex Marka İş Birlikleri Daveti — %85 Üretici Payı & %0 Üyelik Ücreti";
  const body = `Merhaba ${creator.name} (${creator.handle}),\n\n${creator.city} ve Türkiye genelinde ${creator.category} kategorisindeki içeriklerinizi beğeniyle takip ediyoruz.\n\nMarkalarla içerik üreticilerini şeffaf ve güvenli şekilde buluşturan pazaryerimiz InfluNex'te (https://www.influnex.com.tr) yerinizi almanız için sizi davet etmek istedik:\n• %0 Üyelik ve Listeleme Ücreti\n• Tamamlanan İş Birliklerinde %85 Üretici Payı\n• Güvenli Ödeme Koruması\n\nÜcretsiz profilinizi oluşturmak için:\nhttps://www.influnex.com.tr/tr/kayit?role=CREATOR\n\nSevgiler,\nInfluNex Yönetimi`;
  return `https://mail.google.com/mail/?view=cm&fs=1&to=${encodeURIComponent(
    creator.email
  )}&su=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`;
}

export function resolveCitySlugFromName(cityNameTr: string): string {
  return (
    INITIAL_CITIES.find((c) => c.nameTr === cityNameTr)?.slug || "istanbul"
  );
}

export function resolveCategorySlugFromName(catNameTr: string): string {
  return (
    INITIAL_CATEGORIES.find((c) => c.nameTr === catNameTr)?.slugTr ||
    "guzellik"
  );
}
