import {
  INITIAL_CATEGORIES,
  INITIAL_CITIES,
} from "@/lib/data/catalog";
import { calculateCommissionBreakdown } from "@/lib/finance/commission";
import type { UserRole } from "@/lib/types/domain";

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
  platform: "INSTAGRAM" | "TIKTOK" | "YOUTUBE" | "UGC";
  followers: number;
  erPercent: number;
  isLeader: boolean;
  email: string;
  socialUrl: string;
  status: "APPROVED" | "PENDING_REVIEW";
}

export interface RealLedgerOrder {
  orderCode: string;
  brandName: string;
  creatorName: string;
  serviceTitle: string;
  grossTl: number;
  bankTransactionRef: string;
  state: "PAYMENT_REVIEW" | "PAID" | "COMPLETED" | "PAYOUT_COMPLETED";
  adDisclosureVerified: boolean;
  publishUrl?: string;
  createdAt: string;
}

export interface RealCampaignItem {
  id: string;
  brandName: string;
  title: string;
  city: string;
  category: string;
  platform: "INSTAGRAM" | "TIKTOK" | "YOUTUBE" | "UGC";
  budgetTl: number;
  proposalCount: number;
  status: "OPEN" | "CLOSED";
  createdAt: string;
}

export const REAL_STORAGE_KEYS = {
  CREATORS: "influnex_real_creators_v1",
  ORDERS: "influnex_real_orders_v1",
  CAMPAIGNS: "influnex_real_campaigns_v1",
  SERVICES: "influnex_real_services_v1",
} as const;

export const VERIFIED_REAL_CREATORS: RealCreatorItem[] = [
  {
    id: "cr_adana_guzellik_guldkoc",
    name: "Gül Koç",
    handle: "@guldkoc",
    username: "guldkoc",
    city: "Adana",
    category: "Güzellik & Kozmetik",
    platform: "INSTAGRAM",
    followers: 10398,
    erPercent: 5.8,
    isLeader: true,
    email: "",
    socialUrl: "https://www.instagram.com/guldkoc/",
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

export function readLocalSavedCreatorEmails(): Record<string, string> {
  const emailMap: Record<string, string> = {};
  try {
    const raw = window.localStorage.getItem(REAL_STORAGE_KEYS.CREATORS);
    if (raw) {
      for (const item of JSON.parse(raw) as RealCreatorItem[]) {
        if (item.email) emailMap[item.id] = item.email;
      }
    }
  } catch {
    // ignore
  }
  return emailMap;
}

export function normalizeRemoteOrders(
  docs: Partial<RealLedgerOrder>[]
): RealLedgerOrder[] {
  return docs
    .filter((d) => d.orderCode && d.brandName)
    .map((data) => ({
      orderCode: data.orderCode!,
      brandName: data.brandName!,
      creatorName: data.creatorName || "Gül Koç (@guldkoc)",
      serviceTitle: data.serviceTitle || "",
      grossTl: Number(data.grossTl || 0),
      bankTransactionRef: data.bankTransactionRef || "",
      state: data.state || "PAYMENT_REVIEW",
      adDisclosureVerified: Boolean(data.adDisclosureVerified),
      publishUrl: data.publishUrl,
      createdAt: data.createdAt || "",
    }));
}

export function normalizeRemoteCampaigns(
  docs: (Partial<RealCampaignItem> & {
    budgetMinorUnits?: number;
    categorySlug?: string;
    requestedPlatforms?: string[];
    proposalsCount?: number;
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
      return {
        id: data.id!,
        brandName: data.brandName || "",
        title: data.title!,
        city: data.city || "Adana",
        category: data.category || catMatch?.nameTr || "Güzellik & Kozmetik",
        platform,
        budgetTl,
        proposalCount: Number(data.proposalCount ?? data.proposalsCount ?? 0),
        status: data.status === "OPEN" ? "OPEN" : "CLOSED",
        createdAt: data.createdAt || "",
      };
    });
}

export function mergeRemoteCreators(
  docs: (Partial<RealCreatorItem> & {
    displayName?: string;
    cityNameTr?: string;
    primaryPlatform?: string;
    totalFollowers?: number;
    averageEngagementRate?: number;
    isInfluencerLeader?: boolean;
    socialProfileUrl?: string;
    categorySlugs?: string[];
  })[]
): RealCreatorItem[] {
  const savedEmails = readLocalSavedCreatorEmails();
  const merged: RealCreatorItem[] = VERIFIED_REAL_CREATORS.map((c) => ({
    ...c,
    email: savedEmails[c.id] || c.email,
  }));

  for (const data of docs) {
    const resolvedName = data.name || data.displayName;
    if (
      data.id &&
      resolvedName &&
      !merged.some((existing) => existing.id === data.id)
    ) {
      const firstCatSlug = data.categorySlugs?.[0];
      const catLabel =
        INITIAL_CATEGORIES.find((c) => c.slugTr === firstCatSlug)?.nameTr ||
        data.category ||
        "Güzellik & Kozmetik";
      merged.push({
        id: data.id,
        name: resolvedName,
        handle: data.handle || `@${data.username || "creator"}`,
        username: data.username || data.id,
        city: data.city || data.cityNameTr || "Adana",
        category: catLabel,
        platform: (data.platform ||
          data.primaryPlatform ||
          "INSTAGRAM") as RealCreatorItem["platform"],
        followers: Number(data.followers ?? data.totalFollowers ?? 0),
        erPercent: Number(data.erPercent ?? data.averageEngagementRate ?? 0),
        isLeader: Boolean(data.isLeader ?? data.isInfluencerLeader),
        email: savedEmails[data.id] || data.email || "",
        socialUrl: data.socialUrl || data.socialProfileUrl || "",
        status: data.status === "PENDING_REVIEW" ? "PENDING_REVIEW" : "APPROVED",
      });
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
  const merged: RealCreatorServiceItem[] = [...VERIFIED_REAL_SERVICES];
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
        creatorName: data.creatorName || data.creatorUsername || "Gül Koç",
        creatorHandle:
          data.creatorHandle ||
          (data.creatorUsername ? `@${data.creatorUsername}` : "@guldkoc"),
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
