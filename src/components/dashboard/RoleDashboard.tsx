"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import type {
  BrandOfferRecord,
  CampaignDistributionMode,
  CampaignType,
  OrderStatus,
} from "@/lib/types/domain";
import dynamic from "next/dynamic";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  onAuthStateChanged,
  signInWithPopup,
  signOut,
  type User,
} from "firebase/auth";
import {
  collection,
  doc,
  getDoc,
  getDocs,
  query,
  where,
} from "firebase/firestore";
import {
  CheckCircle2,
  Compass,
  CreditCard,
  Crown,
  Database,
  Download,
  ExternalLink,
  FileCheck2,
  Globe,
  HandCoins,
  LayoutDashboard,
  Lock,
  LogOut,
  Mail,
  Megaphone,
  Menu,
  Package,
  PlusCircle,
  RefreshCw,
  ShieldCheck,
  Sparkles,
  Tags,
  TrendingUp,
  UserCheck,
  UserPlus,
  BarChart3,
  Users,
  X,
} from "lucide-react";
import { buildInitialsAvatarDataUri } from "@/lib/avatar";
import {
  sanitizeLiveUsernameInput,
  slugifyTurkishUsername,
} from "@/lib/text/turkishSlug";
import { safeAdvertiserReturnPath, withReturnPath } from "@/lib/auth/returnPath";
import { isSuperAdminEmail } from "@/lib/auth/roles";
import {
  clearAuthSessionHint,
  markAuthSessionHint,
} from "@/lib/client/authSessionHint";
import {
  formatPhoneDisplay,
  normalizePhoneNumber,
  PHONE_VALIDATION_ERROR_TR,
} from "@/lib/contact/phone";
import {
  campaignPackBrief,
  campaignPackTotalTl,
  findCampaignPack,
} from "@/lib/campaigns/campaignPacks";
import {
  campaignUsageRights,
  fixedProductShipping,
} from "@/lib/campaigns/campaignTerms";
import { getClientAttributionForSubmit } from "@/lib/analytics/utmAttribution";
import {
  INITIAL_CATEGORY_OPTIONS as INITIAL_CATEGORIES,
  INITIAL_CITY_OPTIONS as INITIAL_CITIES,
} from "@/lib/data/catalogOptions";
import { formatMinorUnits, sanitizeCsvCell } from "@/lib/finance/commission";
import {
  isIncompleteThousandsDraft,
  MIN_CAMPAIGN_BUDGET_TL,
  MIN_LISTING_PRICE_TL,
  parseTlAmountInput,
  tlAmountError,
} from "@/lib/finance/tlAmountInput";
import {
  normalizeCustomLinks,
} from "@/lib/social/creatorSocialLinks";
import { resolveDigitalCardThemeKey } from "@/lib/kart/cardThemes";
import {
  getInfluNexAuth,
  getInfluNexFirestore,
  getInfluNexGoogleProvider,
} from "@/lib/firebase/client";
import { INFLUNEX_TENANT_ID } from "@/lib/firebase/isolation";
import type { SelectedServiceOrderDraft } from "./AdvertiserCockpitView";
import type { DistributePoolPayload } from "./FollowerPoolDistributor";
import type { CreatorProfileDraft } from "./CreatorStudioView";

function PanelSectionLoader() {
  return (
    <div className="rounded-3xl border border-slate-200 bg-white p-8 text-center text-sm font-semibold text-slate-500">
      Bölüm yükleniyor...
    </div>
  );
}

const AdminAttributionSection = dynamic(
  () =>
    import("./AdminAttributionSection").then(
      (m) => m.AdminAttributionSection
    ),
  { loading: () => <PanelSectionLoader /> }
);
const AdminAuditAndLedgerSection = dynamic(
  () =>
    import("./AdminAuditAndLedgerSection").then(
      (m) => m.AdminAuditAndLedgerSection
    ),
  { loading: () => <PanelSectionLoader /> }
);
const AdminBrandOffersSection = dynamic(
  () =>
    import("./AdminBrandOffersSection").then((m) => m.AdminBrandOffersSection),
  { loading: () => <PanelSectionLoader /> }
);
const AdminCampaignsSection = dynamic(
  () => import("./AdminCampaignsSection").then((m) => m.AdminCampaignsSection),
  { loading: () => <PanelSectionLoader /> }
);
const AdminCategoriesSection = dynamic(
  () =>
    import("./AdminCategoriesSection").then((m) => m.AdminCategoriesSection),
  { loading: () => <PanelSectionLoader /> }
);
const AdminCreatorsSection = dynamic(
  () => import("./AdminCreatorsSection").then((m) => m.AdminCreatorsSection),
  { loading: () => <PanelSectionLoader /> }
);
const AdminLedgerSection = dynamic(
  () => import("./AdminLedgerSection").then((m) => m.AdminLedgerSection),
  { loading: () => <PanelSectionLoader /> }
);
const AdminMailSection = dynamic(
  () => import("./AdminMailSection").then((m) => m.AdminMailSection),
  { loading: () => <PanelSectionLoader /> }
);
const AdminMembersSection = dynamic(
  () => import("./AdminMembersSection").then((m) => m.AdminMembersSection),
  { loading: () => <PanelSectionLoader /> }
);
const AdminPackagesSection = dynamic(
  () => import("./AdminPackagesSection").then((m) => m.AdminPackagesSection),
  { loading: () => <PanelSectionLoader /> }
);
const AdminSeoSection = dynamic(
  () => import("./AdminSeoSection").then((m) => m.AdminSeoSection),
  { loading: () => <PanelSectionLoader /> }
);
const AdvertiserCockpitView = dynamic(
  () => import("./AdvertiserCockpitView").then((m) => m.AdvertiserCockpitView),
  { loading: () => <PanelSectionLoader /> }
);
const CreatorStudioView = dynamic(
  () => import("./CreatorStudioView").then((m) => m.CreatorStudioView),
  { loading: () => <PanelSectionLoader /> }
);
import {
  type AdminAttributionHitItem,
  type AdminAuditLogItem,
  type AdminLedgerEntryItem,
  type AdminOrderEventItem,
  type AdvertiserProfileSummary,
  type BankTransferDetailsInfo,
  type CreatorPayoutSummary,
  type RealCampaignItem,
  type RealCreatorItem,
  type RealCreatorServiceItem,
  type RealLedgerOrder,
  type RealProposalItem,
  type RegisteredMemberItem,
  type RoleDashboardProps,
  type WorkspaceRole,
  mergeRemoteCreators,
  mergeRemoteServices,
  normalizeRemoteCampaigns,
  normalizeRemoteOrders,
  resolveCategorySlugFromName,
  resolveCitySlugFromName,
  safeCommissionBreakdown,
} from "./dashboardTypes";

export {
  type RealCampaignItem,
  type RealCreatorItem,
  type RealCreatorServiceItem,
  type RealLedgerOrder,
};

export function RoleDashboard({ locale, role }: RoleDashboardProps) {
  const router = useRouter();
  const [user, setUser] = useState<User | null>(null);
  const [verifiedAdmin, setVerifiedAdmin] = useState(false);
  const [hasOwnCreatorRecord, setHasOwnCreatorRecord] = useState(false);
  const [authBusy, setAuthBusy] = useState(false);
  const [authError, setAuthError] = useState("");
  const [checking, setChecking] = useState(true);
  const [activeViewRole, setActiveViewRole] = useState<WorkspaceRole>(role);
  const [activeTab, setActiveTab] = useState<string>("overview");
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [syncingWorkspace, setSyncingWorkspace] = useState(false);
  const [lastSyncLabel, setLastSyncLabel] = useState<string>("");
  const [registeredMembers, setRegisteredMembers] = useState<
    RegisteredMemberItem[]
  >([]);

  const [adminCreators, setAdminCreators] = useState<RealCreatorItem[]>([]);
  const [ledgerOrders, setLedgerOrders] = useState<RealLedgerOrder[]>([]);
  const [ledgerFilter, setLedgerFilter] = useState<string>("ALL");
  const [adminCampaigns, setAdminCampaigns] = useState<RealCampaignItem[]>([]);
  const [creatorServices, setCreatorServices] = useState<
    RealCreatorServiceItem[]
  >([]);
  const [creatorCommissionsMap, setCreatorCommissionsMap] = useState<
    Record<string, number>
  >({});
  const [categoryFloorPricesMap, setCategoryFloorPricesMap] = useState<
    Record<string, number>
  >({});
  const [adminBrandOffers, setAdminBrandOffers] = useState<BrandOfferRecord[]>(
    []
  );
  const [unreadMailCount, setUnreadMailCount] = useState<number>(0);

  // Load lightweight unread badge from Firestore cache (0 IMAP cost).
  useEffect(() => {
    if (!verifiedAdmin || !user || activeViewRole !== "ADMIN") return;
    let cancelled = false;
    void (async () => {
      try {
        const token = await user.getIdToken();
        const res = await fetch("/api/v1/admin/mail/status", {
          headers: { Authorization: `Bearer ${token}` },
        });
        if (!res.ok || cancelled) return;
        const data = await res.json();
        if (!cancelled) {
          setUnreadMailCount(Number(data?.state?.unreadInbox ?? 0));
        }
      } catch {
        // non-fatal badge fetch
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [activeViewRole, user, verifiedAdmin]);
  const [adminNotice, setAdminNotice] = useState<string>("");
  const [activityLogs, setActivityLogs] = useState<string[]>([]);
  const [ownCreatorProfile, setOwnCreatorProfile] =
    useState<CreatorProfileDraft>({
      displayName: "",
      username: "",
      city: "İstanbul",
      category: "Güzellik & Kozmetik",
      platform: "INSTAGRAM",
      followers: 0,
      averageViews: 0,
      socialUrl: "",
      tiktokUrl: "",
      youtubeUrl: "",
      xUrl: "",
      linkedinUrl: "",
      websiteUrl: "",
      customLinks: [],
      cardTheme: "slate",
      phone: "",
      bio: "",
      isPublished: false,
    });
  const [profileSaving, setProfileSaving] = useState(false);
  const [profileNotice, setProfileNotice] = useState("");
  const [profileError, setProfileError] = useState("");
  const [packageError, setPackageError] = useState("");

  const [pendingPublishMember, setPendingPublishMember] =
    useState<RegisteredMemberItem | null>(null);
  const [pendingPublishCitySlug, setPendingPublishCitySlug] = useState("");
  const [pendingPublishCatSlug, setPendingPublishCatSlug] = useState("");
  const [pendingPublishBusy, setPendingPublishBusy] = useState(false);

  const [newCrName, setNewCrName] = useState("");
  const [newCrHandle, setNewCrHandle] = useState("");
  const [newCrEmail, setNewCrEmail] = useState("");
  const [newCrCity, setNewCrCity] = useState("Adana");
  const [newCrCategory, setNewCrCategory] = useState("Güzellik & Kozmetik");
  const [newCrPlatform, setNewCrPlatform] =
    useState<RealCreatorItem["platform"]>("INSTAGRAM");
  const [newCrFollowers, setNewCrFollowers] = useState<number>(10000);
  const [newCrIsLeader, setNewCrIsLeader] = useState(false);

  const [newOrdBrand, setNewOrdBrand] = useState("");
  const [newOrdCreator, setNewOrdCreator] = useState("Gül Koç (@guldkoc)");
  const [newOrdService, setNewOrdService] = useState(
    "Instagram Reels Güzellik, Kombin & Yaşam Tarzı Tanıtımı"
  );
  const [newOrdGrossTl, setNewOrdGrossTl] = useState<number>(3500);
  const [newOrdBankRef, setNewOrdBankRef] = useState("");
  const [orderError, setOrderError] = useState("");
  // Blocks a second submit while the first is in flight, so one receipt is not recorded twice.
  const adminOrderSubmitting = useRef(false);
  const deletingMemberUids = useRef<Set<string>>(new Set());
  const deletingCreatorIds = useRef<Set<string>>(new Set());
  const welcomeTriggeredRef = useRef(false);

  const [newCmpBrand, setNewCmpBrand] = useState("");
  const [newCmpTitle, setNewCmpTitle] = useState("");
  const [newCmpCity, setNewCmpCity] = useState("Adana");
  const [newCmpCategory, setNewCmpCategory] = useState("Güzellik & Kozmetik");
  const [newCmpPlatform, setNewCmpPlatform] =
    useState<RealCampaignItem["platform"]>("INSTAGRAM");
  const [newCmpBudgetTl, setNewCmpBudgetTl] = useState<number>(5000);
  const [campaignError, setCampaignError] = useState("");

  const [seoRegionFilter, setSeoRegionFilter] = useState<string>("ALL");

  const [newPkgTitle, setNewPkgTitle] = useState("");
  const [newPkgCreator, setNewPkgCreator] = useState("Gül Koç");
  const [newPkgHandle, setNewPkgHandle] = useState("@guldkoc");
  const [newPkgPlatform, setNewPkgPlatform] =
    useState<RealCreatorServiceItem["platform"]>("INSTAGRAM");
  const [newPkgPriceTl, setNewPkgPriceTl] = useState<number>(3500);
  const [newPkgDeliveryDays, setNewPkgDeliveryDays] = useState<number>(3);
  const [newPkgRevisions, setNewPkgRevisions] = useState<number>(2);
  const [newPkgUsage, setNewPkgUsage] = useState(
    "Organik Paylaşım + 30 Gün Dijital Kullanım"
  );

  const [selectedOrderCodeForDelivery, setSelectedOrderCodeForDelivery] =
    useState<string>("");
  const [creatorPublishUrl, setCreatorPublishUrl] = useState("");
  const [creatorDeliveryMsg, setCreatorDeliveryMsg] = useState("");

  const [advBrandName, setAdvBrandName] = useState("");
  const [advPhone, setAdvPhone] = useState("");
  const [advContactSaving, setAdvContactSaving] = useState(false);
  const [advContactNotice, setAdvContactNotice] = useState("");
  const [advContactError, setAdvContactError] = useState("");
  const [advWebsite, setAdvWebsite] = useState("");
  const [advBriefDesc, setAdvBriefDesc] = useState("");
  const [advBudgetTl, setAdvBudgetTl] = useState<number>(5000);
  const [advPlatform, setAdvPlatform] = useState<
    "INSTAGRAM" | "TIKTOK" | "YOUTUBE" | "UGC"
  >("INSTAGRAM");
  const [advCategorySlug, setAdvCategorySlug] = useState<string>("guzellik");
  const [advCampaignType, setAdvCampaignType] = useState<CampaignType>("PAID");
  const [advFundingModel, setAdvFundingModel] = useState<
    "PREPAID" | "POSTPAID_PER_ORDER"
  >("PREPAID");
  const [advDistributionMode, setAdvDistributionMode] =
    useState<CampaignDistributionMode>("MANUAL_PROPOSALS");
  const [advPoolUgcEnabled, setAdvPoolUgcEnabled] = useState<boolean>(true);
  const [advPoolUgcAddonTl, setAdvPoolUgcAddonTl] = useState<number>(1500);
  const [advPoolMaxSharePercent, setAdvPoolMaxSharePercent] =
    useState<number>(25);
  const [bankDetails, setBankDetails] =
    useState<BankTransferDetailsInfo | null>(null);
  const [creatorPayoutsMap, setCreatorPayoutsMap] = useState<
    Record<string, CreatorPayoutSummary>
  >({});
  const [advertiserProfilesMap, setAdvertiserProfilesMap] = useState<
    Record<string, AdvertiserProfileSummary>
  >({});
  const [financialLedgerEntries, setFinancialLedgerEntries] = useState<
    AdminLedgerEntryItem[]
  >([]);
  const [adminOrderEvents, setAdminOrderEvents] = useState<
    AdminOrderEventItem[]
  >([]);
  const [adminAuditLogs, setAdminAuditLogs] = useState<AdminAuditLogItem[]>(
    []
  );
  const [adminAttributionHits, setAdminAttributionHits] = useState<
    AdminAttributionHitItem[]
  >([]);
  const [creatorPayoutInfo, setCreatorPayoutInfo] =
    useState<CreatorPayoutSummary>({
      iban: "",
      formattedIban: "",
      bankName: "",
      bankAccountHolder: "",
      taxStatus: "INDIVIDUAL_WITHHOLDING",
      taxOffice: "",
      taxNumber: "",
    });
  const [payoutSaving, setPayoutSaving] = useState(false);
  const [payoutNotice, setPayoutNotice] = useState("");
  const [payoutError, setPayoutError] = useState("");
  const [advProductDetails, setAdvProductDetails] = useState<string>("");
  const [advShipsProduct, setAdvShipsProduct] = useState<boolean>(true);
  const [advAffiliatePercent, setAdvAffiliatePercent] = useState<number>(12);
  const [advAiResult, setAdvAiResult] = useState<Record<string, unknown> | null>(
    null
  );
  const [advPublishing, setAdvPublishing] = useState(false);
  const [advStatusNotice, setAdvStatusNotice] = useState("");
  const [advStatusError, setAdvStatusError] = useState("");
  const [selectedServiceDraft, setSelectedServiceDraft] =
    useState<SelectedServiceOrderDraft | null>(null);

  const [proposals, setProposals] = useState<RealProposalItem[]>([]);
  const [selectedCampaignId, setSelectedCampaignId] = useState<string>("");
  const [proposalPriceTl, setProposalPriceTl] = useState<number>(3500);
  const [proposalDays, setProposalDays] = useState<number>(3);
  const [proposalPitch, setProposalPitch] = useState<string>("");
  const [proposalBusy, setProposalBusy] = useState<boolean>(false);
  const [proposalNotice, setProposalNotice] = useState<string>("");
  const [proposalError, setProposalError] = useState<string>("");

  useEffect(() => {
    if (typeof window === "undefined") return;
    const sp = new URLSearchParams(window.location.search);
    const tabParam = sp.get("tab");
    if (tabParam) setActiveTab(tabParam);
    const cmpParam = sp.get("campaignId");
    if (cmpParam) setSelectedCampaignId(cmpParam);

    const preset = sp.get("preset");
    const pack = findCampaignPack(preset);
    const budgetParam = Number(sp.get("budgetTl") || 0);
    const fundingParam = sp.get("funding");
    const typeParam = sp.get("type") as CampaignType | null;
    if (preset || budgetParam >= 500 || fundingParam === "PREPAID") {
      if (fundingParam === "PREPAID") setAdvFundingModel("PREPAID");
      if (typeParam && ["PAID", "UGC", "HYBRID", "PRODUCT", "AFFILIATE", "EXPERIENCE"].includes(typeParam)) {
        setAdvCampaignType(typeParam);
      }
      if (Number.isFinite(budgetParam) && budgetParam >= 500 && budgetParam <= 5_000_000) {
        setAdvBudgetTl(Math.round(budgetParam));
      }
      if (pack) {
        setAdvCampaignType(pack.campaignType);
        setAdvFundingModel("PREPAID");
        setAdvPlatform(pack.platform);
        if (pack.categorySlug) setAdvCategorySlug(pack.categorySlug);
        setAdvShipsProduct(pack.shipsProduct !== false);
        setAdvBudgetTl(campaignPackTotalTl(pack));
        setAdvBriefDesc((prev) => prev || campaignPackBrief(pack));
      }
      if (!tabParam && role === "ADVERTISER") {
        setActiveTab("campaigns");
      }
    }

    try {
      const savedDraftRaw = window.sessionStorage.getItem(
        "influnex_pending_adv_draft"
      );
      if (savedDraftRaw) {
        const parsedDraft = JSON.parse(savedDraftRaw) as {
          brandName?: string;
          website?: string;
          briefDesc?: string;
          budgetTl?: number;
          search?: string;
        };
        if (parsedDraft.brandName) setAdvBrandName(parsedDraft.brandName);
        if (parsedDraft.website) setAdvWebsite(parsedDraft.website);
        // A draft left from an earlier visit must not replace the pack just chosen;
        // one saved on this same link is the brand's own edit and is kept.
        const draftApplies =
          !pack || parsedDraft.search === window.location.search;
        if (parsedDraft.briefDesc && draftApplies) {
          setAdvBriefDesc(parsedDraft.briefDesc);
        }
        if (
          draftApplies &&
          typeof parsedDraft.budgetTl === "number" &&
          parsedDraft.budgetTl >= 500
        ) {
          setAdvBudgetTl(parsedDraft.budgetTl);
        }
      }
    } catch {
      // ignore storage errors
    }
    const srvId = sp.get("serviceId");
    if (srvId) {
      // Title and price come from the stored package: the amount in a link can be edited by anyone.
      const creatorParam = (sp.get("creator") || "").trim();
      void (async () => {
        try {
          const res = await fetch(
            `/api/v1/creators/${encodeURIComponent(creatorParam)}`
          );
          const payload = (await res.json().catch(() => ({}))) as {
            profile?: { username?: string };
            services?: {
              id: string;
              titleTr: string;
              priceMinorUnits: number;
            }[];
          };
          const service = res.ok
            ? payload.services?.find((s) => s.id === srvId)
            : undefined;
          if (!service || !(service.priceMinorUnits > 0)) {
            setAdvStatusError(
              "Seçtiğiniz paket artık yayında değil. Lütfen yayıncının profilinden güncel paketi seçin."
            );
            return;
          }
          setSelectedServiceDraft({
            serviceId: service.id,
            creatorUsername: payload.profile?.username || creatorParam,
            serviceTitle: service.titleTr,
            priceTl: service.priceMinorUnits / 100,
          });
        } catch {
          setAdvStatusError(
            "Paket bilgisi yüklenemedi. Lütfen sayfayı yenileyip tekrar deneyin."
          );
        }
      })();
    }
  }, []);

  function pushLog(msg: string) {
    setAdminNotice(msg);
    setActivityLogs((prev) => [
      `${new Date().toLocaleTimeString("tr-TR", {
        hour: "2-digit",
        minute: "2-digit",
      })} — ${msg}`,
      ...prev.slice(0, 14),
    ]);
  }

  useEffect(() => {
    setActiveViewRole(role);
  }, [role]);

  /**
   * Sends an admin mutation and reports whether the server accepted it. On
   * failure the reason is logged and the panel reloads, so a change the server
   * refused never stays on screen as if it had been saved.
   */
  async function postAdminWorkspace(
    payload: Record<string, unknown>
  ): Promise<{ ok: boolean; data: Record<string, unknown> }> {
    if (!user) return { ok: false, data: {} };
    let failure = "Sunucuya ulaşılamadı.";
    try {
      const idToken = await user.getIdToken();
      const res = await fetch("/api/v1/admin/workspace", {
        method: "POST",
        headers: {
          Authorization: `Bearer ${idToken}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify(payload),
      });
      const data = (await res.json().catch(() => ({}))) as Record<
        string,
        unknown
      >;
      if (res.ok) return { ok: true, data };
      failure = typeof data.error === "string" ? data.error : `HTTP ${res.status}`;
    } catch {
      // network failure: reported below
    }
    pushLog(`Hata: İşlem kaydedilemedi. ${failure}`);
    void syncRemoteWorkspace(user);
    return { ok: false, data: {} };
  }

  async function syncRemoteWorkspace(activeUser: User) {
    setSyncingWorkspace(true);
    try {
      const idToken = await activeUser.getIdToken();
      const res = await fetch("/api/v1/admin/workspace", {
        headers: { Authorization: `Bearer ${idToken}` },
      });
      if (!res.ok) return;
      const payload = (await res.json()) as {
        orders?: Partial<RealLedgerOrder>[];
        campaigns?: Partial<RealCampaignItem>[];
        creators?: Partial<RealCreatorItem>[];
        privateEmails?: Record<string, string>;
        privatePhones?: Record<string, string>;
        privatePayouts?: Record<string, CreatorPayoutSummary>;
        creatorCommissions?: Record<string, number>;
        categoryFloorPrices?: Record<string, number>;
        brandOffers?: BrandOfferRecord[];
        advertiserPhones?: Record<string, string>;
        advertiserProfiles?: Record<string, AdvertiserProfileSummary>;
        services?: Partial<RealCreatorServiceItem & { priceMinorUnits?: number }>[];
        users?: Record<string, unknown>[];
        proposals?: Record<string, unknown>[];
        ledgerEntries?: AdminLedgerEntryItem[];
        orderEvents?: AdminOrderEventItem[];
        auditLogs?: AdminAuditLogItem[];
        attributionHits?: AdminAttributionHitItem[];
      };
      setLedgerOrders(
        normalizeRemoteOrders(payload.orders || [], { includeClosed: true })
      );
      setAdminCampaigns(normalizeRemoteCampaigns(payload.campaigns || []));
      setCreatorPayoutsMap(payload.privatePayouts || {});
      setCreatorCommissionsMap(payload.creatorCommissions || {});
      setCategoryFloorPricesMap(payload.categoryFloorPrices || {});
      setAdminBrandOffers(
        Array.isArray(payload.brandOffers) ? payload.brandOffers : []
      );
      setAdvertiserProfilesMap(payload.advertiserProfiles || {});
      setFinancialLedgerEntries(
        Array.isArray(payload.ledgerEntries) ? payload.ledgerEntries : []
      );
      setAdminOrderEvents(
        Array.isArray(payload.orderEvents) ? payload.orderEvents : []
      );
      setAdminAuditLogs(
        Array.isArray(payload.auditLogs) ? payload.auditLogs : []
      );
      setAdminAttributionHits(
        Array.isArray(payload.attributionHits) ? payload.attributionHits : []
      );
      setAdminCreators(
        mergeRemoteCreators(
          payload.creators || [],
          payload.privateEmails || {},
          payload.privatePhones || {}
        )
      );
      const ownRawCreator = (payload.creators || []).find(
        (c) => String(c.id || "") === activeUser.uid
      ) as (Record<string, unknown> & Partial<RealCreatorItem>) | undefined;
      if (ownRawCreator) {
        const ownCatSlugs = Array.isArray(ownRawCreator.categorySlugs)
          ? ownRawCreator.categorySlugs
          : [];
        const ownFirstCat = ownCatSlugs[0] ? String(ownCatSlugs[0]) : "";
        const ownCatLabel =
          INITIAL_CATEGORIES.find((c) => c.slugTr === ownFirstCat)?.nameTr ||
          String(ownRawCreator.category || "Güzellik & Kozmetik");
        const rawLinks =
          ownRawCreator.socialLinks &&
          typeof ownRawCreator.socialLinks === "object"
            ? (ownRawCreator.socialLinks as Record<string, unknown>)
            : {};
        setHasOwnCreatorRecord(true);
        setOwnCreatorProfile({
          displayName: String(
            ownRawCreator.displayName || ownRawCreator.name || "Gül Koç"
          ),
          username: String(ownRawCreator.username || "guldkoc"),
          city: String(ownRawCreator.cityNameTr || ownRawCreator.city || "Adana"),
          category: ownCatLabel,
          platform: String(
            ownRawCreator.primaryPlatform || ownRawCreator.platform || "INSTAGRAM"
          ) as RealCreatorServiceItem["platform"],
          followers: Number(
            ownRawCreator.totalFollowers ?? ownRawCreator.followers ?? 0
          ),
          averageViews: Number(
            (ownRawCreator as Record<string, unknown>).averageViews ?? 0
          ),
          socialUrl: String(
            ownRawCreator.socialProfileUrl || ownRawCreator.socialUrl || ""
          ),
          tiktokUrl:
            typeof rawLinks.TIKTOK === "string" ? rawLinks.TIKTOK : "",
          youtubeUrl:
            typeof rawLinks.YOUTUBE === "string" ? rawLinks.YOUTUBE : "",
          xUrl: typeof rawLinks.X === "string" ? rawLinks.X : "",
          linkedinUrl:
            typeof rawLinks.LINKEDIN === "string" ? rawLinks.LINKEDIN : "",
          websiteUrl:
            typeof rawLinks.WEBSITE === "string" ? rawLinks.WEBSITE : "",
          customLinks: normalizeCustomLinks(ownRawCreator.customLinks),
          cardTheme:
            resolveDigitalCardThemeKey(ownRawCreator.cardTheme) || "slate",
          phone: formatPhoneDisplay(
            payload.privatePhones?.[activeUser.uid] || ""
          ),
          bio: String(ownRawCreator.bioTr || ""),
          avatarUrl:
            typeof ownRawCreator.avatarUrl === "string"
              ? ownRawCreator.avatarUrl
              : activeUser.photoURL || "",
          portfolio: Array.isArray(ownRawCreator.portfolio)
            ? ownRawCreator.portfolio
            : [],
          socialVerified: Boolean(
            (ownRawCreator as Record<string, unknown>).verificationBadges &&
              typeof (ownRawCreator as Record<string, unknown>)
                .verificationBadges === "object" &&
              (
                (ownRawCreator as Record<string, unknown>)
                  .verificationBadges as Record<string, unknown>
              ).socialVerified
          ),
          isPublished: true,
        });
      } else {
        setHasOwnCreatorRecord(false);
      }
      setCreatorServices(mergeRemoteServices(payload.services || []));
      if (Array.isArray(payload.users)) {
        setRegisteredMembers(
          payload.users.map((u) => {
            const rawRole = String(u.role || "ADVERTISER");
            const safeRole: RegisteredMemberItem["role"] =
              rawRole === "ADMIN" || rawRole === "CREATOR"
                ? rawRole
                : "ADVERTISER";
            const uid = String(u.uid || u.id || "");
            const rawPhone = String(
              u.phone ||
                payload.privatePhones?.[uid] ||
                payload.advertiserPhones?.[uid] ||
                ""
            );
            return {
              uid,
              displayName: String(u.displayName || ""),
              email: String(u.email || ""),
              phone: rawPhone,
              role: safeRole,
              citySlug: String(u.citySlug || ""),
              primaryCategory: String(u.primaryCategory || ""),
              creatorMode: String(u.creatorMode || ""),
              socialHandle: String(u.socialHandle || ""),
              ...(u.attribution && typeof u.attribution === "object"
                ? {
                    attribution:
                      u.attribution as RegisteredMemberItem["attribution"],
                  }
                : {}),
              createdAt: String(u.createdAt || ""),
            };
          })
        );
      }
      setLastSyncLabel(
        new Date().toLocaleTimeString("tr-TR", {
          hour: "2-digit",
          minute: "2-digit",
          second: "2-digit",
        })
      );
      try {
        const bankRes = await fetch("/api/v1/payments/bank-details", {
          headers: { Authorization: `Bearer ${idToken}` },
        });
        if (bankRes.ok) {
          setBankDetails((await bankRes.json()) as BankTransferDetailsInfo);
        }
      } catch {
        // ignore bank config fetch
      }
      const mapProposalItems = (
        items: Record<string, unknown>[]
      ): RealProposalItem[] =>
        items.map((item) => {
          const status: RealProposalItem["status"] =
            item.status === "ACCEPTED"
              ? "ACCEPTED"
              : item.status === "REJECTED"
                ? "REJECTED"
                : "PENDING";
          return {
            id: String(item.id || ""),
            campaignId: String(item.campaignId || ""),
            advertiserId: String(item.advertiserId || ""),
            creatorId: String(item.creatorId || ""),
            creatorUsername: String(item.creatorUsername || "creator"),
            creatorDisplayName: String(
              item.creatorDisplayName || "İçerik Üreticisi"
            ),
            priceTl:
              typeof item.priceTl === "number"
                ? item.priceTl
                : Math.round(Number(item.priceMinorUnits || 0) / 100),
            deliveryDays: Number(item.deliveryDays || 3),
            pitchMessage: String(item.pitchMessage || ""),
            status,
            createdAt: String(item.createdAt || ""),
          };
        });

      if (Array.isArray(payload.proposals)) {
        setProposals(mapProposalItems(payload.proposals));
      } else {
        try {
          const prpRes = await fetch("/api/v1/proposals", {
            headers: { Authorization: `Bearer ${idToken}` },
          });
          if (prpRes.ok) {
            const prpData = (await prpRes.json()) as {
              items?: Record<string, unknown>[];
            };
            if (Array.isArray(prpData.items)) {
              // Keep all proposals in Admin workspace state; CreatorStudioView scopes ownProposals separately.
              setProposals(mapProposalItems(prpData.items));
            }
          }
        } catch {
          // keep current proposals state
        }
      }
    } catch {
      // keep current state if network request fails
    } finally {
      setSyncingWorkspace(false);
    }
  }

  async function syncUserFirestoreWorkspace(activeUser: User) {
    try {
      const db = getInfluNexFirestore();
      const [
        profileSnap,
        userSnap,
        privateCreatorSnap,
        advProfileSnap,
        ownServicesSnap,
        campaignsSnap,
        advOrdersSnap,
        crOrdersSnap,
      ] = await Promise.all([
        getDoc(
          doc(db, "influnex_publicCreatorProfiles", activeUser.uid)
        ).catch(() => null),
        getDoc(doc(db, "influnex_users", activeUser.uid)).catch(() => null),
        getDoc(
          doc(db, "influnex_privateCreatorProfiles", activeUser.uid)
        ).catch(() => null),
        getDoc(doc(db, "influnex_advertiserProfiles", activeUser.uid)).catch(
          () => null
        ),
        getDocs(
          query(
            collection(db, "influnex_services"),
            where("creatorId", "==", activeUser.uid)
          )
        ).catch(() => null),
        getDocs(
          query(
            collection(db, "influnex_campaigns"),
            where("tenantId", "==", INFLUNEX_TENANT_ID),
            where("status", "==", "OPEN")
          )
        ).catch(() => null),
        getDocs(
          query(
            collection(db, "influnex_orders"),
            where("tenantId", "==", INFLUNEX_TENANT_ID),
            where("advertiserId", "==", activeUser.uid)
          )
        ).catch(() => null),
        getDocs(
          query(
            collection(db, "influnex_orders"),
            where("tenantId", "==", INFLUNEX_TENANT_ID),
            where("creatorId", "==", activeUser.uid)
          )
        ).catch(() => null),
      ]);

      const userData = userSnap?.exists()
        ? (userSnap.data() as Record<string, unknown>)
        : {};
      if (
        !userData.welcomeEmailSentAt &&
        !welcomeTriggeredRef.current &&
        role !== "ADMIN"
      ) {
        welcomeTriggeredRef.current = true;
        void (async () => {
          try {
            await activeUser.reload().catch(() => undefined);
            if (!activeUser.emailVerified) return;
            const freshToken = await activeUser.getIdToken(true);
            const res = await fetch("/api/auth/welcome", {
              method: "POST",
              keepalive: true,
              headers: {
                Authorization: `Bearer ${freshToken}`,
                "Content-Type": "application/json",
                "x-influnex-locale": locale,
              },
              body: JSON.stringify({
                role: role === "CREATOR" ? "CREATOR" : "ADVERTISER",
                locale: locale === "en" ? "en" : "tr",
              }),
            });
            if (!res.ok) {
              welcomeTriggeredRef.current = false;
            }
          } catch {
            welcomeTriggeredRef.current = false;
          }
        })();
      }
      const privateCreatorData = privateCreatorSnap?.exists()
        ? (privateCreatorSnap.data() as Record<string, unknown>)
        : {};
      const advProfileData = advProfileSnap?.exists()
        ? (advProfileSnap.data() as Record<string, unknown>)
        : {};
      const ownPhone = formatPhoneDisplay(
        String(
          privateCreatorData.phone ||
            advProfileData.phone ||
            userData.phone ||
            ""
        )
      );

      if (role === "ADVERTISER") {
        const resolvedAdvBrand = String(
          advProfileData.brandName ||
            advProfileData.companyName ||
            userData.displayName ||
            activeUser.displayName ||
            ""
        ).trim();
        if (resolvedAdvBrand) {
          setAdvBrandName((prev) => prev || resolvedAdvBrand);
        }
        if (ownPhone) {
          setAdvPhone((prev) => prev || ownPhone);
        }
      }

      if (profileSnap?.exists()) {
        const p = profileSnap.data() as Record<string, unknown>;
        const firstCatSlug = Array.isArray(p.categorySlugs)
          ? String(p.categorySlugs[0] || "")
          : "";
        const catName =
          INITIAL_CATEGORIES.find((c) => c.slugTr === firstCatSlug)?.nameTr ||
          "Güzellik & Kozmetik";
        setOwnCreatorProfile({
          displayName: String(
            p.displayName || activeUser.displayName || userData.displayName || ""
          ),
          username: String(p.username || ""),
          city: String(p.cityNameTr || "İstanbul"),
          category: catName,
          platform: String(
            p.primaryPlatform || "INSTAGRAM"
          ) as RealCreatorServiceItem["platform"],
          followers: Number(p.totalFollowers || 0),
          averageViews: Number(p.averageViews || 0),
          socialUrl: String(p.socialProfileUrl || ""),
          tiktokUrl:
            p.socialLinks &&
            typeof p.socialLinks === "object" &&
            typeof (p.socialLinks as Record<string, unknown>).TIKTOK === "string"
              ? String((p.socialLinks as Record<string, unknown>).TIKTOK)
              : "",
          youtubeUrl:
            p.socialLinks &&
            typeof p.socialLinks === "object" &&
            typeof (p.socialLinks as Record<string, unknown>).YOUTUBE === "string"
              ? String((p.socialLinks as Record<string, unknown>).YOUTUBE)
              : "",
          xUrl:
            p.socialLinks &&
            typeof p.socialLinks === "object" &&
            typeof (p.socialLinks as Record<string, unknown>).X === "string"
              ? String((p.socialLinks as Record<string, unknown>).X)
              : "",
          linkedinUrl:
            p.socialLinks &&
            typeof p.socialLinks === "object" &&
            typeof (p.socialLinks as Record<string, unknown>).LINKEDIN === "string"
              ? String((p.socialLinks as Record<string, unknown>).LINKEDIN)
              : "",
          websiteUrl:
            p.socialLinks &&
            typeof p.socialLinks === "object" &&
            typeof (p.socialLinks as Record<string, unknown>).WEBSITE === "string"
              ? String((p.socialLinks as Record<string, unknown>).WEBSITE)
              : "",
          customLinks: normalizeCustomLinks(p.customLinks),
          cardTheme: resolveDigitalCardThemeKey(p.cardTheme) || "slate",
          phone: ownPhone,
          bio: String(p.bioTr || ""),
          avatarUrl:
            typeof p.avatarUrl === "string" && p.avatarUrl
              ? p.avatarUrl
              : activeUser.photoURL || "",
          portfolio: Array.isArray(p.portfolio) ? p.portfolio : [],
          socialVerified: Boolean(
            p.verificationBadges &&
              typeof p.verificationBadges === "object" &&
              (p.verificationBadges as Record<string, unknown>).socialVerified
          ),
          isPublished: p.status === "APPROVED",
        });
      } else {
        const defaultName = String(
          userData.displayName || activeUser.displayName || ""
        ).trim();
        const emailPrefix = sanitizeLiveUsernameInput(
          (activeUser.email || "").split("@")[0] ?? ""
        );
        const cityMatch = INITIAL_CITIES.find(
          (c) => c.slug === String(userData.citySlug || "")
        );
        const catMatch = INITIAL_CATEGORIES.find(
          (c) => c.slugTr === String(userData.primaryCategory || "")
        );
        if (role === "ADVERTISER" && defaultName) {
          setAdvBrandName((prev) => prev || defaultName);
        }
        setOwnCreatorProfile({
          displayName: defaultName,
          username: emailPrefix.length >= 3 ? emailPrefix : "",
          city: cityMatch?.nameTr || "İstanbul",
          category: catMatch?.nameTr || "Güzellik & Kozmetik",
          platform:
            String(userData.creatorMode || "") === "UGC_ONLY"
              ? "UGC"
              : "INSTAGRAM",
          followers: 0,
          socialUrl: "",
          tiktokUrl: "",
          youtubeUrl: "",
          xUrl: "",
          linkedinUrl: "",
          websiteUrl: "",
          customLinks: [],
          cardTheme: "slate",
          phone: ownPhone,
          bio: "",
          avatarUrl: activeUser.photoURL || "",
          isPublished: false,
        });
      }

      if (ownServicesSnap) {
        const ownServices: RealCreatorServiceItem[] = ownServicesSnap.docs.map(
          (d) => {
            const data = d.data() as Partial<
              RealCreatorServiceItem & {
                titleTr?: string;
                creatorUsername?: string;
                revisionCount?: number;
                usageRightsTr?: string;
                priceMinorUnits?: number;
              }
            >;
            return {
              id: d.id,
              title: data.title || data.titleTr || "Hizmet Paketi",
              creatorName:
                data.creatorName || activeUser.displayName || "İçerik Üreticisi",
              creatorHandle:
                data.creatorHandle ||
                (data.creatorUsername ? `@${data.creatorUsername}` : ""),
              platform: (data.platform ||
                "INSTAGRAM") as RealCreatorServiceItem["platform"],
              priceTl: Number(
                data.priceTl ||
                  (data.priceMinorUnits
                    ? Math.round(data.priceMinorUnits / 100)
                    : 0)
              ),
              deliveryDays: Number(data.deliveryDays || 3),
              revisions: Number(data.revisions ?? data.revisionCount ?? 1),
              usageScope: data.usageScope || data.usageRightsTr || "",
            };
          }
        );
        setCreatorServices(ownServices);
      } else {
        setCreatorServices([]);
      }

      if (campaignsSnap) {
        setAdminCampaigns(
          normalizeRemoteCampaigns(
            campaignsSnap.docs.map((d) => d.data() as Partial<RealCampaignItem>)
          )
        );
      }
      const orderDocs = [
        ...(advOrdersSnap?.docs.map(
          (d) => ({ id: d.id, ...d.data() }) as Partial<RealLedgerOrder>
        ) || []),
        ...(crOrdersSnap?.docs.map(
          (d) => ({ id: d.id, ...d.data() }) as Partial<RealLedgerOrder>
        ) || []),
      ];
      setLedgerOrders(normalizeRemoteOrders(orderDocs));

      try {
        const idToken = await activeUser.getIdToken();
        const authHeaders = { Authorization: `Bearer ${idToken}` };
        const [bankRes, prpRes, mineRes, creatorsRes, payRes] =
          await Promise.all([
            fetch("/api/v1/payments/bank-details", {
              headers: authHeaders,
            }).catch(() => null),
            fetch("/api/v1/proposals", {
              headers: authHeaders,
            }).catch(() => null),
            role === "ADVERTISER"
              ? fetch("/api/v1/campaigns?mine=true", {
                  headers: authHeaders,
                }).catch(() => null)
              : Promise.resolve(null),
            role === "ADVERTISER"
              ? fetch("/api/v1/creators").catch(() => null)
              : Promise.resolve(null),
            role === "CREATOR"
              ? fetch("/api/v1/creators/payout-info", {
                  headers: authHeaders,
                }).catch(() => null)
              : Promise.resolve(null),
          ]);

        if (bankRes?.ok) {
          setBankDetails((await bankRes.json()) as BankTransferDetailsInfo);
        }
        if (role === "ADVERTISER") {
          if (mineRes?.ok) {
            const mineData = (await mineRes.json()) as {
              items?: Partial<RealCampaignItem>[];
            };
            if (Array.isArray(mineData.items)) {
              setAdminCampaigns(normalizeRemoteCampaigns(mineData.items));
            }
          }
          if (creatorsRes?.ok) {
            const creatorsData = (await creatorsRes.json()) as {
              items?: Record<string, unknown>[];
            };
            if (Array.isArray(creatorsData.items)) {
              setAdminCreators(mergeRemoteCreators(creatorsData.items));
            }
          }
        } else if (role === "CREATOR") {
          if (payRes?.ok) {
            const payData = (await payRes.json()) as CreatorPayoutSummary;
            setCreatorPayoutInfo({
              iban: payData.iban || "",
              formattedIban: payData.formattedIban || "",
              bankName: payData.bankName || "",
              bankAccountHolder: payData.bankAccountHolder || "",
              taxStatus:
                payData.taxStatus === "COMPANY_INVOICE"
                  ? "COMPANY_INVOICE"
                  : "INDIVIDUAL_WITHHOLDING",
              taxOffice: payData.taxOffice || "",
              taxNumber: payData.taxNumber || "",
            });
          }
        }
        if (prpRes?.ok) {
          const prpData = (await prpRes.json()) as {
            items?: Record<string, unknown>[];
          };
          if (Array.isArray(prpData.items)) {
            setProposals(
              prpData.items.map((item) => ({
                id: String(item.id || ""),
                campaignId: String(item.campaignId || ""),
                advertiserId: String(item.advertiserId || ""),
                creatorId: String(item.creatorId || ""),
                creatorUsername: String(item.creatorUsername || "creator"),
                creatorDisplayName: String(
                  item.creatorDisplayName || "İçerik Üreticisi"
                ),
                priceTl: Math.round(Number(item.priceMinorUnits || 0) / 100),
                deliveryDays: Number(item.deliveryDays || 3),
                pitchMessage: String(item.pitchMessage || ""),
                status:
                  item.status === "ACCEPTED" || item.status === "REJECTED"
                    ? item.status
                    : "PENDING",
                createdAt: String(item.createdAt || ""),
              }))
            );
          }
        }
      } catch {
        // ignore offline proposal fetch
      }
    } catch {
      // keep safe initial state
    }
  }

  useEffect(() => {
    const auth = getInfluNexAuth();
    return onAuthStateChanged(
      auth,
      async (nextUser) => {
        if (!nextUser) {
          clearAuthSessionHint();
          setUser(null);
          setVerifiedAdmin(false);
          setChecking(false);
          return;
        }
        markAuthSessionHint();

        try {
          const token = await nextUser.getIdTokenResult();
          const superAdminMatch = isSuperAdminEmail(nextUser.email);
          let claimRole = token.claims.role as WorkspaceRole | undefined;
          if (
            !superAdminMatch &&
            role !== "ADMIN" &&
            claimRole !== "CREATOR" &&
            claimRole !== "ADVERTISER" &&
            claimRole !== "ADMIN"
          ) {
            const syncRes = await fetch("/api/auth/profile", {
              method: "POST",
              headers: {
                Authorization: `Bearer ${token.token}`,
                "Content-Type": "application/json",
                "x-influnex-locale": locale,
              },
              body: JSON.stringify({
                role,
                ...(getClientAttributionForSubmit()
                  ? { attribution: getClientAttributionForSubmit() }
                  : {}),
              }),
            }).catch(() => null);
            if (syncRes?.ok) {
              const refreshedToken = await nextUser.getIdTokenResult(true);
              claimRole = refreshedToken.claims.role as
                | WorkspaceRole
                | undefined;
            }
          }
          const isAdminAccount =
            (superAdminMatch || claimRole === "ADMIN") && nextUser.emailVerified;
          const effectiveRole: WorkspaceRole = isAdminAccount
            ? "ADMIN"
            : claimRole === "CREATOR" || claimRole === "ADVERTISER"
              ? claimRole
              : role === "ADMIN"
                ? "ADVERTISER"
                : role;

          setUser(nextUser);
          setVerifiedAdmin(isAdminAccount);

          if (role === "ADMIN" && !isAdminAccount) {
            const destination =
              effectiveRole === "CREATOR"
                ? `/${locale}/yayinci/panel`
                : `/${locale}/reklamveren/panel`;
            router.replace(destination);
            return;
          }

          setChecking(false);
          if (isAdminAccount) {
            void syncRemoteWorkspace(nextUser);
          } else {
            try {
              window.sessionStorage.removeItem("influnex_pending_adv_draft");
            } catch {
              // ignore storage errors
            }
            void syncUserFirestoreWorkspace(nextUser);
          }
        } catch {
          setUser(nextUser);
          setVerifiedAdmin(false);
          setChecking(false);
        }
      },
      () => {
        setChecking(false);
      }
    );
  }, [locale, role, router]);

  async function handleGoogleSuperAdminLogin() {
    setAuthBusy(true);
    setAuthError("");
    try {
      const cred = await signInWithPopup(
        getInfluNexAuth(),
        getInfluNexGoogleProvider()
      );
      const idToken = await cred.user.getIdToken();
      await fetch("/api/auth/profile", {
        method: "POST",
        headers: {
          Authorization: `Bearer ${idToken}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({ role: "ADVERTISER" }),
      }).catch(() => null);
      await cred.user.getIdToken(true);
      if (!isSuperAdminEmail(cred.user.email)) {
        setAuthError("Bu alana yalnızca yetkili Süperadmin hesapları erişebilir.");
      }
    } catch (err) {
      setAuthError(
        err instanceof Error ? err.message : "Google doğrulaması tamamlanamadı."
      );
    } finally {
      setAuthBusy(false);
    }
  }

  function savePendingAdvertiserDraft() {
    try {
      window.sessionStorage.setItem(
        "influnex_pending_adv_draft",
        JSON.stringify({
          brandName: advBrandName,
          website: advWebsite,
          briefDesc: advBriefDesc,
          budgetTl: advBudgetTl,
          search: window.location.search,
        })
      );
    } catch {
      // ignore storage quota errors
    }
  }

  async function handleQuickGoogleRoleLogin(targetRole: "ADVERTISER" | "CREATOR") {
    setAuthBusy(true);
    setAuthError("");
    try {
      if (targetRole === "ADVERTISER") savePendingAdvertiserDraft();
      const cred = await signInWithPopup(
        getInfluNexAuth(),
        getInfluNexGoogleProvider()
      );
      const idToken = await cred.user.getIdToken();
      await fetch("/api/auth/profile", {
        method: "POST",
        headers: {
          Authorization: `Bearer ${idToken}`,
          "Content-Type": "application/json",
          "x-influnex-locale": locale,
        },
        body: JSON.stringify({
          role: targetRole,
          ...(targetRole === "ADVERTISER" && advBrandName.trim()
            ? { displayName: advBrandName.trim() }
            : {}),
          ...(getClientAttributionForSubmit()
            ? { attribution: getClientAttributionForSubmit() }
            : {}),
        }),
      }).catch(() => null);
      await cred.user.getIdToken(true);
    } catch (err) {
      setAuthError(
        err instanceof Error ? err.message : "Google girişi tamamlanamadı."
      );
    } finally {
      setAuthBusy(false);
    }
  }

  async function handleSignOut() {
    clearAuthSessionHint();
    setVerifiedAdmin(false);
    await signOut(getInfluNexAuth()).catch(() => undefined);
    router.replace(`/${locale}/giris`);
  }

  async function handleSaveOwnCreatorProfile(e: React.FormEvent) {
    e.preventDefault();
    if (!user) return;
    setProfileNotice("");
    setProfileError("");

    const cleanName = ownCreatorProfile.displayName.trim();
    const cleanUsername = sanitizeLiveUsernameInput(
      ownCreatorProfile.username.trim()
    );

    if (cleanName.length < 2) {
      setProfileError("Ad Soyad / Kanal Adı en az 2 karakter olmalıdır.");
      return;
    }
    if (cleanUsername.length < 3) {
      setProfileError(
        "Profil kullanıcı adı en az 3 karakter olmalıdır (yalnızca a-z, 0-9, -)."
      );
      return;
    }

    const rawPhone = (ownCreatorProfile.phone || "").trim();
    const normalizedPhone = rawPhone ? normalizePhoneNumber(rawPhone) : null;
    if (!normalizedPhone) {
      setProfileError(PHONE_VALIDATION_ERROR_TR);
      return;
    }

    setProfileSaving(true);
    try {
      const citySlug = resolveCitySlugFromName(ownCreatorProfile.city);
      const categorySlug = resolveCategorySlugFromName(
        ownCreatorProfile.category
      );
      const idToken = await user.getIdToken();
      const res = await fetch("/api/v1/creators/me", {
        method: "POST",
        headers: {
          Authorization: `Bearer ${idToken}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          displayName: cleanName,
          username: cleanUsername,
          citySlug,
          cityNameTr: ownCreatorProfile.city,
          categorySlug,
          platform: ownCreatorProfile.platform,
          followers: Math.max(0, Number(ownCreatorProfile.followers) || 0),
          averageViews: Math.max(0, Number(ownCreatorProfile.averageViews) || 0),
          socialUrl: ownCreatorProfile.socialUrl.trim(),
          tiktokUrl: (ownCreatorProfile.tiktokUrl || "").trim(),
          youtubeUrl: (ownCreatorProfile.youtubeUrl || "").trim(),
          xUrl: (ownCreatorProfile.xUrl || "").trim(),
          linkedinUrl: (ownCreatorProfile.linkedinUrl || "").trim(),
          websiteUrl: (ownCreatorProfile.websiteUrl || "").trim(),
          customLinks: normalizeCustomLinks(ownCreatorProfile.customLinks),
          cardTheme: ownCreatorProfile.cardTheme || "slate",
          phone: normalizedPhone,
          bio: ownCreatorProfile.bio.trim(),
          avatarUrl: ownCreatorProfile.avatarUrl || user.photoURL || "",
          portfolio: ownCreatorProfile.portfolio || [],
        }),
      });
      const payload = (await res.json().catch(() => ({}))) as {
        error?: string;
        profile?: {
          avatarUrl?: string;
          averageViews?: number;
          portfolio?: CreatorProfileDraft["portfolio"];
          customLinks?: CreatorProfileDraft["customLinks"];
          cardTheme?: CreatorProfileDraft["cardTheme"];
        };
      };
      if (!res.ok) {
        setProfileError(
          payload.error || "Profil kaydedilirken sunucu doğrulama hatası oluştu."
        );
        return;
      }

      setOwnCreatorProfile((prev) => ({
        ...prev,
        displayName: cleanName,
        username: cleanUsername,
        phone: formatPhoneDisplay(normalizedPhone),
        averageViews:
          typeof payload.profile?.averageViews === "number"
            ? payload.profile.averageViews
            : prev.averageViews,
        avatarUrl: payload.profile?.avatarUrl || prev.avatarUrl,
        portfolio: payload.profile?.portfolio || prev.portfolio,
        customLinks:
          Array.isArray(payload.profile?.customLinks)
            ? payload.profile.customLinks
            : prev.customLinks,
        cardTheme: payload.profile?.cardTheme || prev.cardTheme,
        isPublished: true,
      }));
      setProfileNotice(
        `Profiliniz ve dijital kartvizitiniz kaydedildi; /${locale}/influencer/${cleanUsername} ve /kart/${cleanUsername} adreslerinde yayına alındı.`
      );
    } catch (err) {
      setProfileError(
        err instanceof Error
          ? `Profil kaydedilemedi: ${err.message}`
          : "Profil kaydedilirken bir hata oluştu."
      );
    } finally {
      setProfileSaving(false);
    }
  }

  async function handleSaveAdvertiserContact(e: React.FormEvent) {
    e.preventDefault();
    if (!user) return;
    setAdvContactNotice("");
    setAdvContactError("");

    const normalizedPhone = normalizePhoneNumber(advPhone);
    if (!normalizedPhone) {
      setAdvContactError(PHONE_VALIDATION_ERROR_TR);
      return;
    }

    setAdvContactSaving(true);
    try {
      const idToken = await user.getIdToken();
      const res = await fetch("/api/v1/advertisers/me", {
        method: "POST",
        headers: {
          Authorization: `Bearer ${idToken}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          brandName: advBrandName.trim(),
          phone: normalizedPhone,
        }),
      });
      const payload = (await res.json().catch(() => ({}))) as {
        error?: string;
        phone?: string;
      };
      if (!res.ok) {
        setAdvContactError(
          payload.error || "Telefon numarası kaydedilirken bir hata oluştu."
        );
        return;
      }
      setAdvPhone(formatPhoneDisplay(payload.phone || normalizedPhone));
      setAdvContactNotice(
        "Yetkili telefon numaranız güvenle kaydedildi (yalnızca Süperadmin görebilir)."
      );
    } catch {
      setAdvContactError("Telefon numarası kaydedilirken bağlantı hatası oluştu.");
    } finally {
      setAdvContactSaving(false);
    }
  }

  async function handleAddCreatorPackage(e: React.FormEvent) {
    e.preventDefault();
    if (!newPkgTitle.trim()) return;
    setPackageError("");

    const typedPrice = String(
      new FormData(e.currentTarget as HTMLFormElement).get("pkgPrice") ?? ""
    );
    if (isIncompleteThousandsDraft(typedPrice)) {
      setPackageError(
        "2.500 yazıyorsanız noktadan sonra üç rakam girin. Noktasız 2500 de olur."
      );
      return;
    }
    const priceTl = Math.round(
      typedPrice.trim() ? parseTlAmountInput(typedPrice) : newPkgPriceTl
    );
    const priceError = tlAmountError(priceTl, "Paket fiyatı");
    if (priceError) {
      setPackageError(priceError);
      return;
    }
    const resolvedCreatorName = verifiedAdmin
      ? newPkgCreator.trim() || "Gül Koç"
      : ownCreatorProfile.displayName.trim() ||
        user?.displayName ||
        "İçerik Üreticisi";
    const resolvedUsername = verifiedAdmin
      ? sanitizeLiveUsernameInput(newPkgHandle.trim() || "guldkoc")
      : sanitizeLiveUsernameInput(ownCreatorProfile.username.trim()) ||
        (user?.uid.slice(0, 10).toLowerCase() ?? "creator");

    const item: RealCreatorServiceItem = {
      id: `srv_${Date.now()}`,
      title: newPkgTitle.trim(),
      creatorName: resolvedCreatorName,
      creatorHandle: `@${resolvedUsername}`,
      platform: newPkgPlatform,
      priceTl,
      deliveryDays: Math.max(1, Number(newPkgDeliveryDays) || 3),
      revisions: Math.max(0, Number(newPkgRevisions) || 1),
      usageScope: newPkgUsage.trim() || "Organik Paylaşım + Dijital Kullanım",
    };

    const matchedCreator = verifiedAdmin
      ? adminCreators.find(
          (c) => c.username.toLowerCase() === resolvedUsername
        )
      : undefined;
    if (verifiedAdmin && !matchedCreator) {
      setPackageError(
        `@${resolvedUsername} kullanıcı adına sahip kayıtlı bir yayıncı profili bulunamadı.`
      );
      return;
    }
    const creatorId = verifiedAdmin
      ? matchedCreator?.id || ""
      : user?.uid || "";

    if (!creatorId) {
      setPackageError("Paket eklemek için oturum açmış olmanız gerekiyor.");
      return;
    }

    const servicePayload = {
      id: item.id,
      creatorId,
      creatorUsername: resolvedUsername,
      titleTr: item.title,
      titleEn: item.title,
      serviceTypeSlug:
        item.platform === "UGC"
          ? "ugc-reklam-videosu"
          : item.platform === "YOUTUBE"
            ? "youtube-urun-tanitimi"
            : item.platform === "TIKTOK"
              ? "tiktok-video"
              : "instagram-reels",
      platform: item.platform,
      descriptionTr: `${item.title} — ${item.usageScope}`,
      priceMinorUnits: Math.max(10_000, Math.round(item.priceTl * 100)),
      deliveryDays: item.deliveryDays,
      revisionCount: item.revisions,
      usageRightsTr: item.usageScope,
      paidAdsReuseAllowed: item.platform === "UGC",
      isUgcService: item.platform === "UGC",
      isActive: true,
    };

    if (verifiedAdmin) {
      if (
        !(
          await postAdminWorkspace({
            action: "UPSERT_SERVICE",
            service: servicePayload,
          })
        ).ok
      ) {
        return;
      }
      setCreatorServices((prev) => [item, ...prev]);
    } else if (user) {
      try {
        const idToken = await user.getIdToken();
        const res = await fetch("/api/v1/services", {
          method: "POST",
          headers: {
            Authorization: `Bearer ${idToken}`,
            "Content-Type": "application/json",
          },
          body: JSON.stringify({
            id: item.id,
            title: item.title,
            platform: item.platform,
            priceMinorUnits: servicePayload.priceMinorUnits,
            deliveryDays: item.deliveryDays,
            revisionCount: item.revisions,
            usageScope: item.usageScope,
            isActive: true,
          }),
        });
        const payload = (await res.json().catch(() => ({}))) as {
          error?: string;
        };
        if (!res.ok) {
          setPackageError(
            payload.error ||
              "Paket veritabanına kaydedilemedi. Lütfen tekrar deneyin."
          );
          return;
        }
        setCreatorServices((prev) => [item, ...prev]);
      } catch (err) {
        setPackageError(
          err instanceof Error
            ? `Paket kaydedilemedi: ${err.message}`
            : "Paket veritabanına kaydedilemedi. Lütfen tekrar deneyin."
        );
        return;
      }
    }
    pushLog(
      `Yeni hizmet paketi kaydedildi: "${item.title}" (${item.priceTl.toLocaleString("tr-TR")} TL).`
    );
    setNewPkgTitle("");
  }

  async function handleDeleteServicePackage(id: string) {
    setPackageError("");
    if (verifiedAdmin) {
      if (
        !(await postAdminWorkspace({ action: "DELETE_SERVICE", serviceId: id })).ok
      ) {
        return;
      }
      setCreatorServices((prev) => prev.filter((s) => s.id !== id));
      pushLog("Hizmet paketi silindi.");
      return;
    }
    if (user) {
      try {
        const idToken = await user.getIdToken();
        const res = await fetch("/api/v1/services", {
          method: "DELETE",
          headers: {
            Authorization: `Bearer ${idToken}`,
            "Content-Type": "application/json",
          },
          body: JSON.stringify({ serviceId: id }),
        });
        const payload = (await res.json().catch(() => ({}))) as {
          error?: string;
        };
        if (!res.ok) {
          setPackageError(
            payload.error || "Paket silinirken bir hata oluştu."
          );
          return;
        }
        setCreatorServices((prev) => prev.filter((s) => s.id !== id));
        pushLog("Hizmet paketi silindi.");
      } catch (err) {
        setPackageError(
          err instanceof Error
            ? `Paket silinemedi: ${err.message}`
            : "Paket silinirken bir hata oluştu."
        );
      }
    }
  }

  async function handleAddAdminCreator(e: React.FormEvent) {
    e.preventDefault();
    if (!newCrName.trim() || !newCrHandle.trim()) return;
    const cleanUsername = slugifyTurkishUsername(newCrHandle);
    if (cleanUsername.length < 3) return;

    const newItem: RealCreatorItem = {
      id: `cr_${cleanUsername}_${Date.now()}`,
      name: newCrName.trim(),
      handle: `@${cleanUsername}`,
      username: cleanUsername,
      city: newCrCity,
      category: newCrCategory,
      platform: newCrPlatform,
      followers: Math.max(0, Math.round(Number(newCrFollowers) || 0)),
      erPercent: 0,
      isLeader: newCrIsLeader,
      email: newCrEmail.trim(),
      socialUrl: `https://www.instagram.com/${cleanUsername}/`,
      status: "APPROVED",
    };

    if (!(await postAdminWorkspace({
      action: "UPSERT_CREATOR",
      creator: {
        id: newItem.id,
        displayName: newItem.name,
        username: newItem.username,
        socialProfileUrl: newItem.socialUrl,
        citySlug: resolveCitySlugFromName(newItem.city),
        cityNameTr: newItem.city,
        categorySlugs: [resolveCategorySlugFromName(newItem.category)],
        platforms:
          newItem.platform === "UGC"
            ? ["UGC", "INSTAGRAM"]
            : [newItem.platform],
        primaryPlatform: newItem.platform,
        totalFollowers: newItem.followers,
        averageEngagementRate: newItem.erPercent,
        startingPriceMinorUnits: 0,
        headlineTr: `${newItem.city} ${newItem.category} İçerik Üreticisi`,
        headlineEn: `${newItem.city} ${newItem.platform} Content Creator`,
        bioTr: `${newItem.name} (@${newItem.username}), ${newItem.city} merkezli ${newItem.category.toLowerCase()} içerik üreticisi.`,
        bioEn: `${newItem.name} (@${newItem.username}), creator based in ${newItem.city}.`,
        avatarUrl: buildInitialsAvatarDataUri(newItem.name),
        offersUgc: newItem.platform === "UGC",
        isInfluencerLeader: newItem.isLeader,
        status: "APPROVED",
      },
    })).ok) return;

    setAdminCreators((prev) => [newItem, ...prev]);

    if (newItem.email) {
      if (!(await postAdminWorkspace({
        action: "UPSERT_CREATOR_EMAIL",
        creatorId: newItem.id,
        privateEmail: newItem.email,
      })).ok) return;
    }

    pushLog(
      `Gerçek influencer profili eklendi: ${newItem.name} (${newItem.handle} • ${newItem.city}).`
    );
    setNewCrName("");
    setNewCrHandle("");
    setNewCrEmail("");
  }

  function handleUpdateCreatorEmail(id: string, email: string) {
    setAdminCreators(
      adminCreators.map((c) => (c.id === id ? { ...c, email } : c))
    );
  }

  async function handleSaveCreatorEmail(id: string, email: string) {
    const clean = email.trim().toLowerCase();
    if (clean && (!clean.includes("@") || !clean.includes("."))) {
      pushLog("Hata: Geçerli bir e-posta adresi girin.");
      return;
    }
    if (!(await postAdminWorkspace({
      action: "UPSERT_CREATOR_EMAIL",
      creatorId: id,
      privateEmail: clean,
    })).ok) return;
  }

  function handleUpdateCreatorPhone(id: string, phone: string) {
    setAdminCreators(
      adminCreators.map((c) => (c.id === id ? { ...c, phone } : c))
    );
  }

  async function handleSaveCreatorPhone(id: string, phone: string) {
    const clean = phone.trim();
    const normalized = clean ? normalizePhoneNumber(clean) : "";
    if (clean && !normalized) {
      pushLog("Hata: Geçerli bir Türkiye telefon numarası (05xx...) girin.");
      return;
    }
    await postAdminWorkspace({
      action: "UPSERT_CREATOR_PHONE",
      creatorId: id,
      privatePhone: normalized,
    });
  }

  async function handleToggleCreatorLeader(id: string) {
    const target = adminCreators.find((c) => c.id === id);
    if (!target) return;
    const result = await postAdminWorkspace({
      action: "SET_CREATOR_LEADER",
      creatorId: id,
      isInfluencerLeader: !target.isLeader,
    });
    if (!result.ok) return;
    setAdminCreators((prev) =>
      prev.map((c) => (c.id === id ? { ...c, isLeader: !target.isLeader } : c))
    );
    pushLog("Influencer Lideri (👑) rozeti güncellendi.");
  }

  async function handleToggleCreatorSocialVerified(id: string) {
    const target = adminCreators.find((c) => c.id === id);
    if (!target) return;
    const nextVerified = !target.socialVerified;
    const result = await postAdminWorkspace({
      action: "SET_CREATOR_SOCIAL_VERIFIED",
      creatorId: id,
      socialVerified: nextVerified,
    });
    if (!result.ok) return;
    setAdminCreators((prev) =>
      prev.map((c) => (c.id === id ? { ...c, socialVerified: nextVerified } : c))
    );
    pushLog(
      nextVerified
        ? `${target.name} için Sosyal Hesap Doğrulandı rozeti açıldı.`
        : `${target.name} için Sosyal Hesap Doğrulandı rozeti kaldırıldı.`
    );
  }

  async function handleDeleteCreator(id: string) {
    if (deletingCreatorIds.current.has(id)) return;
    deletingCreatorIds.current.add(id);
    const target = adminCreators.find((c) => c.id === id);
    try {
      if (!(await postAdminWorkspace({ action: "DELETE_CREATOR", creatorId: id })).ok) return;
      setAdminCreators((prev) => prev.filter((c) => c.id !== id));
      pushLog(`${target?.name || id} profili listeden silindi.`);
    } finally {
      deletingCreatorIds.current.delete(id);
    }
  }

  async function handleCreateAdminOrder(e: React.FormEvent) {
    e.preventDefault();
    if (!newOrdBrand.trim() || !newOrdCreator.trim() || !newOrdBankRef.trim()) {
      return;
    }
    const grossError = tlAmountError(newOrdGrossTl, "Brüt tutar");
    setOrderError(grossError ?? "");
    if (grossError) return;
    if (
      ledgerOrders.some(
        (o) =>
          o.bankTransactionRef.toLowerCase() ===
          newOrdBankRef.trim().toLowerCase()
      )
    ) {
      pushLog(
        `Hata: "${newOrdBankRef.trim()}" banka referans numarası daha önce kullanılmış!`
      );
      return;
    }

    if (adminOrderSubmitting.current) return;
    adminOrderSubmitting.current = true;
    const result = await postAdminWorkspace({
      action: "UPSERT_ORDER",
      order: {
        brandName: newOrdBrand.trim(),
        creatorName: newOrdCreator.trim(),
        serviceTitle: newOrdService.trim(),
        grossTl: Number(newOrdGrossTl),
        bankTransactionRef: newOrdBankRef.trim(),
        state: "PAYMENT_REVIEW",
        adDisclosureVerified: false,
        createdAt: new Date().toISOString(),
      },
    }).finally(() => {
      adminOrderSubmitting.current = false;
    });
    const savedCode =
      typeof result.data.orderCode === "string" ? result.data.orderCode : "";
    if (!result.ok || !savedCode) return;

    const item: RealLedgerOrder = {
      id: savedCode,
      orderCode: savedCode,
      isWorkflowOrder: false,
      brandName: newOrdBrand.trim(),
      creatorName: newOrdCreator.trim(),
      serviceTitle: newOrdService.trim(),
      grossTl: Number(newOrdGrossTl),
      bankTransactionRef:
        typeof result.data.bankTransactionRef === "string"
          ? result.data.bankTransactionRef
          : newOrdBankRef.trim(),
      state: "PAYMENT_REVIEW",
      rawStatus: "PAYMENT_REVIEW",
      adDisclosureVerified: false,
      createdAt: new Date().toLocaleDateString("tr-TR", {
        day: "2-digit",
        month: "2-digit",
        year: "numeric",
        hour: "2-digit",
        minute: "2-digit",
      }),
    };
    setLedgerOrders((prev) => [item, ...prev]);
    pushLog(
      `Gerçek sipariş kaydedildi: ${savedCode} (${item.brandName} → ${item.creatorName}, ${item.grossTl.toLocaleString("tr-TR")} TL).`
    );
    setNewOrdBrand("");
    setNewOrdBankRef("");
  }

  async function handleOrderWorkflowTransition(
    order: RealLedgerOrder,
    targetStatus: OrderStatus,
    reason: string,
    extra?: Record<string, unknown>
  ): Promise<boolean> {
    if (!user) return false;
    setAdvStatusNotice("");
    setAdvStatusError("");
    setCreatorDeliveryMsg("");

    try {
      const idToken = await user.getIdToken();
      const targetId = order.id || order.orderCode;
      const res = await fetch(`/api/v1/orders/${encodeURIComponent(targetId)}`, {
        method: "POST",
        headers: {
          Authorization: `Bearer ${idToken}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          targetStatus,
          reason,
          ...(extra || {}),
        }),
      });
      const payload = (await res.json().catch(() => ({}))) as {
        order?: Record<string, unknown>;
        error?: string;
      };
      if (!res.ok || !payload.order) {
        const msg =
          payload.error || "Sipariş durumu güncellenirken hata oluştu.";
        setAdvStatusError(msg);
        setCreatorDeliveryMsg(msg);
        if (verifiedAdmin) pushLog(`Hata: ${order.orderCode} güncellenemedi. ${msg}`);
        return false;
      }

      const [normalized] = normalizeRemoteOrders(
        [payload.order as Partial<RealLedgerOrder>],
        { includeClosed: verifiedAdmin }
      );
      if (normalized) {
        setLedgerOrders((prev) =>
          prev.map((item) =>
            item.orderCode === order.orderCode ||
            (order.id && item.id === order.id)
              ? normalized
              : item
          )
        );
      } else if (
        !verifiedAdmin &&
        (targetStatus === "CANCELLED" || targetStatus === "REFUNDED")
      ) {
        setLedgerOrders((prev) =>
          prev.filter((item) => item.orderCode !== order.orderCode)
        );
      }

      const successText = `${order.orderCode} siparişi güncellendi (${normalized?.rawStatus || targetStatus}).`;
      setCreatorDeliveryMsg(successText);
      setAdvStatusNotice(successText);
      if (verifiedAdmin) {
        void syncRemoteWorkspace(user);
      }
      return true;
    } catch {
      const netErr = "Sipariş durumu güncellenirken bağlantı hatası oluştu.";
      setAdvStatusError(netErr);
      setCreatorDeliveryMsg(netErr);
      if (verifiedAdmin) pushLog(`Hata: ${netErr}`);
      return false;
    }
  }

  async function handleOpenOrderContract(order: RealLedgerOrder) {
    if (!user) return;
    try {
      const idToken = await user.getIdToken();
      const targetId = order.id || order.orderCode;
      const res = await fetch(
        `/api/v1/orders/${encodeURIComponent(targetId)}/contract`,
        {
          headers: {
            Authorization: `Bearer ${idToken}`,
          },
        }
      );
      if (!res.ok) {
        const errPayload = (await res.json().catch(() => ({}))) as {
          error?: string;
        };
        setAdvStatusError(
          errPayload.error || "Sözleşme PDF görünümü yüklenemedi."
        );
        return;
      }
      const html = await res.text();
      const blob = new Blob([html], { type: "text/html;charset=utf-8" });
      const blobUrl = URL.createObjectURL(blob);
      const win = window.open(blobUrl, "_blank", "noopener,noreferrer");
      if (!win) {
        const link = document.createElement("a");
        link.href = blobUrl;
        link.download = `influnex-sozlesme-${order.orderCode}.html`;
        link.click();
      }
      setTimeout(() => URL.revokeObjectURL(blobUrl), 60_000);
    } catch {
      setAdvStatusError("Sözleşme açılırken bağlantı hatası oluştu.");
    }
  }

  async function handleAdvanceOrderState(orderCode: string, payoutRef = "") {
    const targetOrder = ledgerOrders.find((o) => o.orderCode === orderCode);
    if (!targetOrder || !user) return;
    const effStatus = targetOrder.rawStatus || targetOrder.state;
    const awaitingPayout =
      effStatus === "COMPLETED" || effStatus === "PAYOUT_PENDING";
    const cleanPayoutRef = payoutRef.trim();

    if (targetOrder.isWorkflowOrder) {
      if (effStatus === "PAYMENT_REVIEW") {
        if (!targetOrder.bankTransactionRef) {
          pushLog(
            `Hata: ${orderCode} için marka henüz banka işlem referansı bildirmedi; ödeme onaylanamaz.`
          );
          return;
        }
        if (!targetOrder.receiptFilePath) {
          pushLog(
            `Hata: ${orderCode} için marka henüz dekont dosyası yüklemedi; ödeme onaylanamaz.`
          );
          return;
        }
        const ok = await handleOrderWorkflowTransition(
          targetOrder,
          "PAID",
          `Admin banka dekontunu onayladı (${targetOrder.bankTransactionRef}).`,
          { bankTransactionRef: targetOrder.bankTransactionRef }
        );
        if (ok) {
          pushLog(
            `${orderCode} banka dekontu onaylandı; tutar güvenli emanete alındı.`
          );
        }
        return;
      }
      if (effStatus === "PUBLISHED") {
        const ok = await handleOrderWorkflowTransition(
          targetOrder,
          "COMPLETED",
          "Admin canlı yayını onayladı; %85 hakediş ödeme kuyruğuna alındı."
        );
        if (ok) pushLog(`${orderCode} tamamlandı ve %85 hakediş açıldı.`);
        return;
      }
      if (awaitingPayout) {
        if (cleanPayoutRef.length < 4) {
          pushLog(
            `Hata: ${orderCode} hakedişi için bankadaki ödeme işlem referansını girin.`
          );
          return;
        }
        const ok = await handleOrderWorkflowTransition(
          targetOrder,
          "PAYOUT_COMPLETED",
          `Admin %85 üretici hakediş ödemesini tamamladı (${cleanPayoutRef}).`,
          { payoutTransactionRef: cleanPayoutRef }
        );
        if (ok) pushLog(`${orderCode} için %85 üretici hakedişi ödendi.`);
        return;
      }
      pushLog(
        `${orderCode} şu anda marka ve yayıncı adımlarında; bu aşamada yönetici onayı gerekmiyor.`
      );
      return;
    }

    // Hand-recorded entry: ask the server for the next step and show what it stored.
    const nextState: RealLedgerOrder["state"] | null =
      targetOrder.state === "PAYMENT_REVIEW"
        ? "PAID"
        : targetOrder.state === "PAID"
          ? "COMPLETED"
          : targetOrder.state === "COMPLETED"
            ? "PAYOUT_COMPLETED"
            : null;
    if (!nextState) {
      pushLog(
        `Hata: ${orderCode} için banka işlem referansı girilmeden ödeme onaylanamaz.`
      );
      return;
    }
    const result = await postAdminWorkspace({
      action: "UPSERT_ORDER",
      order: {
        orderCode: targetOrder.id || targetOrder.orderCode,
        brandName: targetOrder.brandName,
        creatorName: targetOrder.creatorName,
        serviceTitle: targetOrder.serviceTitle,
        grossTl: targetOrder.grossTl,
        bankTransactionRef: targetOrder.bankTransactionRef,
        state: nextState,
        adDisclosureVerified: targetOrder.adDisclosureVerified,
        createdAt: targetOrder.createdAt,
      },
    });
    if (!result.ok) return;
    setLedgerOrders((prev) =>
      prev.map((ord) =>
        ord.orderCode === orderCode
          ? {
              ...ord,
              state: nextState,
              rawStatus: nextState,
              adDisclosureVerified:
                nextState === "COMPLETED" ? true : ord.adDisclosureVerified,
            }
          : ord
      )
    );
    pushLog(
      nextState === "PAID"
        ? `${orderCode} banka dekontu (${targetOrder.bankTransactionRef}) onaylandı; tutar güvenli blokeye alındı.`
        : nextState === "COMPLETED"
          ? `${orderCode} içerik teslimi ve #reklam etiketi onaylandı; sipariş tamamlandı.`
          : `${orderCode} için %85 üretici hakedişi ödendi olarak işaretlendi.`
    );
  }

  async function handleDeleteOrder(orderCode: string) {
    const targetOrder = ledgerOrders.find((o) => o.orderCode === orderCode);
    const result = await postAdminWorkspace({
      action: "DELETE_ORDER",
      orderCode: targetOrder?.id || orderCode,
    });
    if (!result.ok) return;
    setLedgerOrders((prev) => prev.filter((o) => o.orderCode !== orderCode));
    pushLog(`${orderCode} siparişi iptal edildi.`);
    if (user && verifiedAdmin) {
      void syncRemoteWorkspace(user);
    }
  }

  async function handleAddAdminCampaign(e: React.FormEvent) {
    e.preventDefault();
    if (!newCmpBrand.trim() || !newCmpTitle.trim()) return;
    const budgetError = tlAmountError(
      newCmpBudgetTl,
      "Kampanya bütçesi",
      MIN_CAMPAIGN_BUDGET_TL
    );
    setCampaignError(budgetError ?? "");
    if (budgetError) return;
    const item: RealCampaignItem = {
      id: `cmp_${Date.now()}`,
      brandName: newCmpBrand.trim(),
      title: newCmpTitle.trim(),
      city: newCmpCity,
      category: newCmpCategory,
      platform: newCmpPlatform,
      budgetTl: Number(newCmpBudgetTl),
      proposalCount: 0,
      status: "OPEN",
      createdAt: new Date().toLocaleDateString("tr-TR"),
    };
    if (!(await postAdminWorkspace({
      action: "UPSERT_CAMPAIGN",
      campaign: {
        id: item.id,
        title: item.title,
        brandName: item.brandName,
        description: `${item.brandName} tarafından ${item.city} bölgesinde açılan ${item.category} reklam kampanyası.`,
        requestedPlatforms: [item.platform],
        requestedContentType: `${item.platform} İçerik İş Birliği`,
        categorySlug: resolveCategorySlugFromName(item.category),
        budgetMinorUnits: Math.round(item.budgetTl * 100),
        status: "OPEN",
      },
    })).ok) return;
    setAdminCampaigns((prev) => [item, ...prev]);
    pushLog(
      `Yeni reklam kampanyası yayınlandı: "${item.title}" (${item.brandName} • ${item.budgetTl.toLocaleString("tr-TR")} TL).`
    );
    setNewCmpBrand("");
    setNewCmpTitle("");
  }

  async function handleToggleCampaignStatus(id: string) {
    const current = adminCampaigns.find((c) => c.id === id);
    if (!current) return;
    const nextStatus = (current.status === "OPEN" ? "CLOSED" : "OPEN") as
      | "OPEN"
      | "CLOSED";
    if (!(await postAdminWorkspace({
      action: "UPSERT_CAMPAIGN",
      campaign: {
        id: current.id,
        title: current.title,
        brandName: current.brandName,
        requestedPlatforms: [current.platform],
        requestedContentType: `${current.platform} İçerik İş Birliği`,
        categorySlug: resolveCategorySlugFromName(current.category),
        budgetMinorUnits: Math.round(current.budgetTl * 100),
        status: nextStatus,
      },
    })).ok) return;
    setAdminCampaigns((prev) =>
      prev.map((c) => (c.id === id ? { ...c, status: nextStatus } : c))
    );
    pushLog("Kampanya durumu güncellendi.");
  }

  async function handleDeleteCampaign(id: string) {
    if (!(await postAdminWorkspace({ action: "DELETE_CAMPAIGN", campaignId: id })).ok) return;
    setAdminCampaigns((prev) => prev.filter((c) => c.id !== id));
    pushLog("Kampanya ilanı silindi.");
  }

  function handleExportLedgerCsv() {
    const header =
      "\uFEFFSiparisKodu;Tarih;Marka;Influencer;Hizmet;BrutTutarTL;Komisyon15TL;UreticiPayi85TL;BankaRef;Durum\n";
    const rows = ledgerOrders
      .map((o) => {
        const b = safeCommissionBreakdown(o.grossTl * 100);
        return [
          o.orderCode,
          o.createdAt,
          o.brandName,
          o.creatorName,
          o.serviceTitle,
          o.grossTl,
          b.platformCommissionMinorUnits / 100,
          b.creatorNetPayoutMinorUnits / 100,
          o.bankTransactionRef,
          o.state,
        ]
          .map((v) => sanitizeCsvCell(v, ";"))
          .join(";");
      })
      .join("\n");
    const blob = new Blob([header + rows], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `influnex-gercek-muhasebe-defteri-${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  }

  async function handleCreatorDeliverySubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!selectedOrderCodeForDelivery || !creatorPublishUrl.trim() || !user) {
      return;
    }
    setCreatorDeliveryMsg("");

    try {
      const idToken = await user.getIdToken();
      const res = await fetch("/api/v1/orders/user-action", {
        method: "POST",
        headers: {
          Authorization: `Bearer ${idToken}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          action: "SUBMIT_CREATOR_DELIVERY",
          orderCode: selectedOrderCodeForDelivery,
          publishUrl: creatorPublishUrl.trim(),
          sponsorDisclosureConfirmed: true,
        }),
      });
      const payload = (await res.json().catch(() => ({}))) as { error?: string };
      if (!res.ok) {
        setCreatorDeliveryMsg(
          payload.error || "Teslimat kaydedilirken doğrulama hatası oluştu."
        );
        return;
      }

      const next = ledgerOrders.map((o) =>
        o.orderCode === selectedOrderCodeForDelivery
          ? {
              ...o,
              state: "PAID" as const,
              rawStatus: "PUBLISHED" as const,
              adDisclosureVerified: true,
              publishUrl: creatorPublishUrl.trim(),
            }
          : o
      );
      setLedgerOrders(next);
      setCreatorDeliveryMsg(
        `${selectedOrderCodeForDelivery} siparişi için yayın linki kaydedildi. Marka yayını onayladığında sipariş tamamlanır.`
      );
      setCreatorPublishUrl("");
    } catch {
      setCreatorDeliveryMsg("Teslimat gönderilirken ağ hatası oluştu.");
    }
  }

  async function handlePublishAdvertiserCampaign() {
    if (!user) return;
    setAdvStatusNotice("");
    setAdvStatusError("");

    const cleanBrand = advBrandName.trim();
    const cleanDesc = advBriefDesc.trim();
    const cleanWeb = advWebsite.trim();
    if (cleanBrand.length < 2) {
      setAdvStatusError("Lütfen marka adınızı girin.");
      return;
    }
    if (cleanDesc.length < 15) {
      setAdvStatusError(
        "Lütfen tanıtılacak ürün ve kampanya hedefini en az 15 karakter olarak açıklayın."
      );
      return;
    }
    const budgetError = tlAmountError(
      advBudgetTl,
      "Kampanya bütçesi",
      MIN_CAMPAIGN_BUDGET_TL
    );
    if (budgetError) {
      setAdvStatusError(budgetError);
      return;
    }

    const useFollowerPool =
      advCampaignType !== "PRODUCT" &&
      advCampaignType !== "EXPERIENCE" &&
      advFundingModel === "PREPAID" &&
      advDistributionMode === "FOLLOWER_POOL";

    if (useFollowerPool && advPoolUgcEnabled) {
      const ugcErr = tlAmountError(
        advPoolUgcAddonTl,
        "UGC ek ücreti",
        MIN_LISTING_PRICE_TL
      );
      if (ugcErr) {
        setAdvStatusError(ugcErr);
        return;
      }
    }

    const aiTitle =
      advAiResult && typeof advAiResult.campaignTitle === "string"
        ? advAiResult.campaignTitle
        : `${cleanBrand} — ${advPlatform} İş Birliği Kampanyası`;
    const aiDesc =
      advAiResult && typeof advAiResult.campaignDescription === "string"
        ? `${advAiResult.campaignDescription} (${cleanDesc})`
        : `${cleanBrand} markası için ${cleanDesc} kapsamında içerik üreticisi iş birliği ilanı.`;

    const nowDate = new Date();
    const appDeadline = new Date(
      nowDate.getTime() + 14 * 86_400_000
    ).toISOString().slice(0, 10);
    const delDeadline = new Date(
      nowDate.getTime() + 21 * 86_400_000
    ).toISOString().slice(0, 10);

    setAdvPublishing(true);
    try {
      const idToken = await user.getIdToken();
      const res = await fetch("/api/v1/campaigns", {
        method: "POST",
        headers: {
          Authorization: `Bearer ${idToken}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          title: aiTitle.slice(0, 135),
          brandName: cleanBrand,
          ...(cleanWeb.startsWith("http") ? { brandWebsite: cleanWeb } : {}),
          description:
            aiDesc.length >= 30
              ? aiDesc.slice(0, 2800)
              : `${aiDesc} — Doğrulanmış içerik üreticileri başvurabilir.`,
          productOrService: cleanDesc.slice(0, 190),
          targetCountryCode: "TR",
          targetAudience: "Türkiye geneli 18-45 yaş hedef tüketici kitlesi",
          requestedPlatforms: [advPlatform],
          requestedContentType:
            advPlatform === "UGC"
              ? "9:16 Dikey UGC Reklam Videosu"
              : advPlatform === "YOUTUBE"
                ? "YouTube Ürün İnceleme / Entegrasyon"
                : advPlatform === "TIKTOK"
                  ? "TikTok Tanıtım Videosu"
                  : "Instagram Reels + Hikâye",
          categorySlug: advCategorySlug || "guzellik",
          campaignType: advCampaignType,
          ...(getClientAttributionForSubmit()
            ? { attribution: getClientAttributionForSubmit() }
            : {}),
          ...(advCampaignType !== "PRODUCT" && advCampaignType !== "EXPERIENCE"
            ? {
                fundingModel: advFundingModel,
                ...(advFundingModel === "PREPAID"
                  ? {
                      distributionMode: advDistributionMode,
                      ...(advDistributionMode === "FOLLOWER_POOL"
                        ? {
                            poolUgcAddonMinorUnits: advPoolUgcEnabled
                              ? Math.round(advPoolUgcAddonTl * 100)
                              : 0,
                            poolMaxCreatorSharePercent: advPoolMaxSharePercent,
                          }
                        : {}),
                    }
                  : {}),
              }
            : {}),
          ...(advProductDetails.trim()
            ? { productDetails: advProductDetails.trim() }
            : {}),
          ...(advCampaignType === "AFFILIATE"
            ? { affiliateCommissionPercent: advAffiliatePercent }
            : {}),
          budgetMinorUnits: Math.max(50_000, Math.round(advBudgetTl * 100)),
          currency: "TRY",
          minFollowers: advPlatform === "UGC" ? 0 : 2000,
          deliveryDeadline: delDeadline,
          applicationDeadline: appDeadline,
          requiresProductSampleShipping:
            fixedProductShipping(advCampaignType) ?? advShipsProduct,
          usageRights: campaignUsageRights(advCampaignType, advPlatform),
          brandRules:
            "Ticaret Bakanlığı #reklam veya #işbirliği etiketi zorunludur.",
        }),
      });
      const payload = (await res.json().catch(() => ({}))) as Partial<RealCampaignItem> & {
        id?: string;
        campaignCode?: string;
        title?: string;
        error?: string;
        budgetMinorUnits?: number;
        fundingModel?: RealCampaignItem["fundingModel"];
        fundingStatus?: RealCampaignItem["fundingStatus"];
      };
      if (!res.ok) {
        setAdvStatusError(
          payload.error === "VERIFIED_EMAIL_REQUIRED"
            ? "Kampanya yayınlamak için önce e-posta adresinizi doğrulamanız gerekmektedir."
            : payload.error || "Kampanya yayınlanırken doğrulama hatası oluştu."
        );
        return;
      }

      const [normalizedCmp] = normalizeRemoteCampaigns([
        {
          ...payload,
          id: payload.id || `cmp_${Date.now()}`,
          brandName: cleanBrand,
          title: payload.title || aiTitle,
          campaignType: advCampaignType,
          city: "Türkiye",
          categorySlug: advCategorySlug || "guzellik",
          requestedPlatforms: [advPlatform],
          budgetTl: advBudgetTl,
          proposalsCount: 0,
        },
      ]);
      if (normalizedCmp) {
        setAdminCampaigns((prev) => [normalizedCmp, ...prev]);
      }
      setAdvStatusNotice(
        payload.fundingModel === "PREPAID"
          ? `Kampanyanız (${payload.campaignCode || payload.id}) oluşturuldu! Aşağıdaki Havale Talimatları bölümünden ${advBudgetTl.toLocaleString("tr-TR")} TL ödemenizi veya ücretsiz ilana geçiş işlemini yapabilirsiniz.`
          : `Kampanyanız "${payload.title || aiTitle}" başarıyla yayınlandı ve /${locale}/kampanyalar vitrininde başvuruya açıldı!`
      );
      setAdvBriefDesc("");
      setAdvProductDetails("");
      setAdvAiResult(null);
    } catch {
      setAdvStatusError("Kampanya yayınlanırken bağlantı hatası oluştu.");
    } finally {
      setAdvPublishing(false);
    }
  }

  async function handleCreateDirectServiceOrder(brandName: string) {
    if (!user || !selectedServiceDraft) return;
    setAdvStatusNotice("");
    setAdvStatusError("");
    try {
      const idToken = await user.getIdToken();
      const res = await fetch("/api/v1/orders", {
        method: "POST",
        headers: {
          Authorization: `Bearer ${idToken}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          sourceType: "DIRECT_SERVICE",
          advertiserBrandName: brandName,
          serviceId: selectedServiceDraft.serviceId,
          acceptedTermsVersion: "v1.1",
          ...(getClientAttributionForSubmit()
            ? { attribution: getClientAttributionForSubmit() }
            : {}),
        }),
      });
      const payload = (await res.json().catch(() => ({}))) as Partial<RealLedgerOrder> & {
        error?: string;
        message?: string;
      };
      const [newOrd] = res.ok ? normalizeRemoteOrders([payload]) : [];
      if (!newOrd) {
        setAdvStatusError(
          payload.message ||
            payload.error ||
            "Sipariş oluşturulurken bir hata oluştu."
        );
        return;
      }
      setLedgerOrders((prev) => [newOrd, ...prev]);
      setSelectedServiceDraft(null);
      setAdvStatusNotice(
        `Siparişiniz (${newOrd.orderCode}) oluşturuldu! Aşağıdaki "Siparişlerim" bölümünden Havale / EFT / FAST referans numaranızı bildirebilirsiniz.`
      );
    } catch {
      setAdvStatusError("Sipariş oluşturulurken ağ hatası oluştu.");
    }
  }

  async function handleAcceptProposalOrder(proposal: RealProposalItem) {
    if (!user) return;
    setAdvStatusNotice("");
    setAdvStatusError("");
    try {
      const idToken = await user.getIdToken();
      const res = await fetch("/api/v1/orders", {
        method: "POST",
        headers: {
          Authorization: `Bearer ${idToken}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          sourceType: "CAMPAIGN_PROPOSAL",
          advertiserBrandName:
            adminCampaigns.find((c) => c.id === proposal.campaignId)?.brandName ||
            advBrandName.trim() ||
            "Reklamveren Marka",
          proposalId: proposal.id,
          acceptedTermsVersion: "v1.1",
          ...(getClientAttributionForSubmit()
            ? { attribution: getClientAttributionForSubmit() }
            : {}),
        }),
      });
      const payload = (await res.json().catch(() => ({}))) as Partial<RealLedgerOrder> & {
        error?: string;
      };
      const [newOrd] = res.ok ? normalizeRemoteOrders([payload]) : [];
      if (!newOrd) {
        setAdvStatusError(payload.error || "Teklif siparişe dönüştürülemedi.");
        return;
      }
      setProposals((prev) =>
        prev.map((p) =>
          p.id === proposal.id ? { ...p, status: "ACCEPTED" } : p
        )
      );
      setLedgerOrders((prev) => [newOrd, ...prev]);
      setAdminCampaigns((prev) =>
        prev.map((c) => {
          if (c.id !== proposal.campaignId || c.fundingModel !== "PREPAID") {
            return c;
          }
          const nextAllocated = (c.allocatedTl ?? 0) + proposal.priceTl;
          const nextRemaining = Math.max(0, (c.remainingTl ?? 0) - proposal.priceTl);
          return {
            ...c,
            allocatedTl: nextAllocated,
            remainingTl: nextRemaining,
            status: nextRemaining <= 0 ? "CLOSED" : c.status,
          };
        })
      );
      setAdvStatusNotice(
        newOrd.rawStatus === "PAID"
          ? `@${proposal.creatorUsername} teklifi kampanya bütçesinden onaylandı ve ${newOrd.orderCode} siparişi doğrudan çekime hazır (PAID) açıldı!`
          : `@${proposal.creatorUsername} teklifi onaylandı ve ${newOrd.orderCode} numaralı sipariş oluşturuldu!`
      );
    } catch {
      setAdvStatusError("Teklif onaylanırken bağlantı hatası oluştu.");
    }
  }

  async function uploadPaymentReceiptFile(
    file: File,
    target: { orderId?: string; campaignId?: string }
  ): Promise<string> {
    if (!user) throw new Error("Oturum gerekli.");
    const idToken = await user.getIdToken();
    const form = new FormData();
    form.set("file", file);
    if (target.orderId) form.set("orderId", target.orderId);
    if (target.campaignId) form.set("campaignId", target.campaignId);
    const res = await fetch("/api/v1/payments/receipts", {
      method: "POST",
      headers: { Authorization: `Bearer ${idToken}` },
      body: form,
    });
    const payload = (await res.json().catch(() => ({}))) as {
      receiptFilePath?: string;
      error?: string;
    };
    if (!res.ok || !payload.receiptFilePath) {
      throw new Error(payload.error || "Dekont yüklenemedi.");
    }
    return payload.receiptFilePath;
  }

  async function handleOpenPaymentReceipt(receiptFilePath: string) {
    if (!user) return;
    try {
      const idToken = await user.getIdToken();
      const res = await fetch(
        `/api/v1/payments/receipts?path=${encodeURIComponent(receiptFilePath)}`,
        { headers: { Authorization: `Bearer ${idToken}` } }
      );
      if (!res.ok) {
        const payload = (await res.json().catch(() => ({}))) as { error?: string };
        setAdvStatusError(payload.error || "Dekont açılamadı.");
        return;
      }
      const blob = await res.blob();
      const blobUrl = URL.createObjectURL(blob);
      const win = window.open(blobUrl, "_blank", "noopener,noreferrer");
      if (!win) {
        const link = document.createElement("a");
        link.href = blobUrl;
        link.download = "influnex-dekont";
        link.click();
      }
      setTimeout(() => URL.revokeObjectURL(blobUrl), 60_000);
    } catch {
      setAdvStatusError("Dekont açılırken bağlantı hatası oluştu.");
    }
  }

  async function handleCampaignFundingAction(
    campaignId: string,
    actionPayload: Record<string, unknown>
  ) {
    if (!user) return;
    setAdvStatusNotice("");
    setAdvStatusError("");
    try {
      const idToken = await user.getIdToken();
      const payloadToSend = { ...actionPayload };
      if (
        payloadToSend.action === "SUBMIT_FUNDING_REF" &&
        payloadToSend.receiptFile instanceof File
      ) {
        payloadToSend.receiptFilePath = await uploadPaymentReceiptFile(
          payloadToSend.receiptFile,
          { campaignId }
        );
        delete payloadToSend.receiptFile;
      }
      const res = await fetch(
        `/api/v1/campaigns/${encodeURIComponent(campaignId)}/funding`,
        {
          method: "POST",
          headers: {
            Authorization: `Bearer ${idToken}`,
            "Content-Type": "application/json",
          },
          body: JSON.stringify(payloadToSend),
        }
      );
      const data = (await res.json().catch(() => ({}))) as {
        campaign?: Partial<RealCampaignItem>;
        error?: string;
      };
      if (!res.ok || !data.campaign) {
        const errText = data.error || "Kampanya bütçe işlemi tamamlanamadı.";
        setAdvStatusError(errText);
        if (verifiedAdmin) pushLog(`Hata: ${errText}`);
        return;
      }
      const [normalized] = normalizeRemoteCampaigns([data.campaign]);
      if (normalized) {
        setAdminCampaigns((prev) =>
          prev.map((c) => (c.id === campaignId ? { ...c, ...normalized } : c))
        );
      }
      const msg =
        actionPayload.action === "APPROVE_FUNDING"
          ? `${normalized?.campaignCode || campaignId} bütçesi onaylandı ve kampanya vitrinde yayına alındı!`
          : actionPayload.action === "REJECT_FUNDING"
            ? `${normalized?.campaignCode || campaignId} dekontu reddedildi.`
            : actionPayload.action === "COMPLETE_BUDGET_REFUND"
              ? `${normalized?.campaignCode || campaignId} kalan bütçe iadesi tamamlandı.`
              : actionPayload.action === "SWITCH_TO_POSTPAID"
                ? "Kampanyanız beklemeden ücretsiz ilan olarak yayına açıldı!"
                : "Kampanya bütçe durumu güncellendi.";
      setAdvStatusNotice(msg);
      if (verifiedAdmin) pushLog(msg);
    } catch (error) {
      const netErr =
        error instanceof Error &&
        error.message &&
        error.message !== "Failed to fetch"
          ? error.message
          : "Kampanya bütçe işlemi sırasında bağlantı hatası oluştu.";
      setAdvStatusError(netErr);
      if (verifiedAdmin) pushLog(`Hata: ${netErr}`);
    }
  }

  async function handleDistributeCampaignPool(
    campaignId: string,
    payload: DistributePoolPayload
  ): Promise<boolean> {
    if (!user) return false;
    setAdvStatusNotice("");
    setAdvStatusError("");
    try {
      const idToken = await user.getIdToken();
      const res = await fetch(
        `/api/v1/campaigns/${encodeURIComponent(campaignId)}/distribute`,
        {
          method: "POST",
          headers: {
            Authorization: `Bearer ${idToken}`,
            "Content-Type": "application/json",
          },
          body: JSON.stringify(payload),
        }
      );
      const data = (await res.json().catch(() => ({}))) as {
        campaign?: Partial<RealCampaignItem>;
        orders?: Record<string, unknown>[];
        acceptedProposalIds?: string[];
        distribution?: {
          totalGrossMinorUnits?: number;
          totalCreatorNetMinorUnits?: number;
          totalPlatformCommissionMinorUnits?: number;
        };
        error?: string;
      };
      if (!res.ok || !data.campaign) {
        const errText = data.error || "Kampanya bütçe dağıtımı tamamlanamadı.";
        setAdvStatusError(errText);
        if (verifiedAdmin) pushLog(`Hata: ${errText}`);
        return false;
      }
      const [normalizedCmp] = normalizeRemoteCampaigns([data.campaign]);
      if (normalizedCmp) {
        setAdminCampaigns((prev) =>
          prev.map((c) => (c.id === campaignId ? { ...c, ...normalizedCmp } : c))
        );
      }
      if (Array.isArray(data.orders) && data.orders.length > 0) {
        const newOrders = normalizeRemoteOrders(
          data.orders as Parameters<typeof normalizeRemoteOrders>[0]
        );
        if (newOrders.length > 0) {
          setLedgerOrders((prev) => [...newOrders, ...prev]);
        }
      }
      if (Array.isArray(data.acceptedProposalIds) && data.acceptedProposalIds.length > 0) {
        const accSet = new Set(data.acceptedProposalIds);
        setProposals((prev) =>
          prev.map((p) => (accSet.has(p.id) ? { ...p, status: "ACCEPTED" } : p))
        );
      }
      const grossTl = Math.round(
        Number(data.distribution?.totalGrossMinorUnits ?? payload.poolBudgetMinorUnits) /
          100
      );
      const netTl = Math.round(
        Number(data.distribution?.totalCreatorNetMinorUnits ?? 0) / 100
      );
      const createdCount = Array.isArray(data.orders) ? data.orders.length : payload.allocations.length;
      const msg = `${createdCount} üreticiye toplam ${grossTl.toLocaleString("tr-TR")} TL (Yayıncılara net ${netTl.toLocaleString("tr-TR")} TL) takipçi bazlı dağıtıldı ve ${createdCount} güvenceli (PAID) sipariş açıldı!`;
      setAdvStatusNotice(msg);
      if (verifiedAdmin) pushLog(msg);
      return true;
    } catch {
      const netErr = "Bütçe dağıtımı sırasında bağlantı hatası oluştu.";
      setAdvStatusError(netErr);
      if (verifiedAdmin) pushLog(`Hata: ${netErr}`);
      return false;
    }
  }

  async function handleSaveCreatorPayoutInfo(e: React.FormEvent) {
    e.preventDefault();
    if (!user) return;
    setPayoutNotice("");
    setPayoutError("");
    setPayoutSaving(true);
    try {
      const idToken = await user.getIdToken();
      const res = await fetch("/api/v1/creators/payout-info", {
        method: "POST",
        headers: {
          Authorization: `Bearer ${idToken}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          bankAccountHolder: creatorPayoutInfo.bankAccountHolder,
          bankName: creatorPayoutInfo.bankName,
          iban: creatorPayoutInfo.iban,
          taxStatus: creatorPayoutInfo.taxStatus,
          taxOffice: creatorPayoutInfo.taxOffice,
          taxNumber: creatorPayoutInfo.taxNumber,
        }),
      });
      const data = (await res.json().catch(() => ({}))) as CreatorPayoutSummary & {
        error?: string;
      };
      if (!res.ok) {
        setPayoutError(data.error || "IBAN bilgileri kaydedilemedi.");
        return;
      }
      setCreatorPayoutInfo({
        iban: data.iban || "",
        formattedIban: data.formattedIban || "",
        bankName: data.bankName || "",
        bankAccountHolder: data.bankAccountHolder || "",
        taxStatus:
          data.taxStatus === "COMPANY_INVOICE"
            ? "COMPANY_INVOICE"
            : "INDIVIDUAL_WITHHOLDING",
        taxOffice: data.taxOffice || "",
        taxNumber: data.taxNumber || "",
      });
      setPayoutNotice(
        "TR IBAN ve hakediş ödeme bilgileriniz güvenle kaydedildi."
      );
    } catch {
      setPayoutError("IBAN bilgileri kaydedilirken bağlantı hatası oluştu.");
    } finally {
      setPayoutSaving(false);
    }
  }

  async function handleSubmitOrderBankRef(
    orderCode: string,
    bankRef: string,
    receiptFile: File
  ) {
    if (!user) return;
    setAdvStatusNotice("");
    setAdvStatusError("");
    try {
      const order = ledgerOrders.find((o) => o.orderCode === orderCode);
      const orderId = order?.id || orderCode;
      const receiptFilePath = await uploadPaymentReceiptFile(receiptFile, {
        orderId,
      });
      const idToken = await user.getIdToken();
      const res = await fetch("/api/v1/orders/user-action", {
        method: "POST",
        headers: {
          Authorization: `Bearer ${idToken}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          action: "SUBMIT_BANK_REF",
          orderCode,
          bankTransactionRef: bankRef,
          receiptFilePath,
        }),
      });
      const payload = (await res.json().catch(() => ({}))) as { error?: string };
      if (!res.ok) {
        setAdvStatusError(payload.error || "Ödeme bildirimi kaydedilemedi.");
        return;
      }
      setLedgerOrders((prev) =>
        prev.map((o) =>
          o.orderCode === orderCode
            ? {
                ...o,
                bankTransactionRef: bankRef,
                receiptFilePath,
                state: "PAYMENT_REVIEW",
                rawStatus: "PAYMENT_REVIEW",
              }
            : o
        )
      );
      setAdvStatusNotice(
        `${orderCode} siparişi için dekont ve banka işlem referansı (${bankRef}) kaydedildi; yönetici kontrolüne iletildi.`
      );
    } catch (error) {
      setAdvStatusError(
        error instanceof Error ? error.message : "Ödeme bildirimi kaydedilemedi."
      );
    }
  }

  async function handleSubmitCreatorProposal(e: React.FormEvent) {
    e.preventDefault();
    if (!user) return;
    setProposalNotice("");
    setProposalError("");

    const cleanHandle = sanitizeLiveUsernameInput(
      ownCreatorProfile.username.trim()
    );
    if (cleanHandle.length < 3) {
      setProposalError(
        "Teklif göndermeden önce lütfen yukarıdan profil kullanıcı adınızı kaydedin."
      );
      return;
    }
    if (!selectedCampaignId) {
      setProposalError("Lütfen başvurulacak kampanyayı seçin.");
      return;
    }
    const typedProposalPrice = String(
      new FormData(e.currentTarget as HTMLFormElement).get("proposalPrice") ??
        ""
    );
    if (isIncompleteThousandsDraft(typedProposalPrice)) {
      setProposalError(
        "2.500 yazıyorsanız noktadan sonra üç rakam girin. Noktasız 2500 de olur."
      );
      return;
    }
    const proposalAmountTl = Math.round(
      typedProposalPrice.trim()
        ? parseTlAmountInput(typedProposalPrice)
        : proposalPriceTl
    );
    const proposalPriceError = tlAmountError(
      proposalAmountTl,
      "Teklif fiyatı"
    );
    if (proposalPriceError) {
      setProposalError(proposalPriceError);
      return;
    }
    if (proposalPitch.trim().length < 20) {
      setProposalError("Markaya mesajınız en az 20 karakter olmalıdır.");
      return;
    }

    setProposalBusy(true);
    try {
      const idToken = await user.getIdToken();
      const res = await fetch("/api/v1/proposals", {
        method: "POST",
        headers: {
          Authorization: `Bearer ${idToken}`,
          "Content-Type": "application/json",
          "x-influnex-locale": locale,
        },
        body: JSON.stringify({
          campaignId: selectedCampaignId,
          creatorUsername: cleanHandle,
          creatorDisplayName:
            ownCreatorProfile.displayName.trim() ||
            user.displayName ||
            cleanHandle,
          priceMinorUnits: Math.round(proposalAmountTl * 100),
          deliveryDays: Math.max(1, Math.min(60, Number(proposalDays) || 3)),
          pitchMessage: proposalPitch.trim(),
        }),
      });
      const payload = (await res.json().catch(() => ({}))) as {
        id?: string;
        error?: string;
      };
      if (!res.ok) {
        setProposalError(
          payload.error || "Teklif gönderilirken doğrulama hatası oluştu."
        );
        return;
      }

      setProposals((prev) => [
        {
          id: payload.id || `prp_${Date.now()}`,
          campaignId: selectedCampaignId,
          creatorId: user.uid,
          creatorUsername: cleanHandle,
          creatorDisplayName:
            ownCreatorProfile.displayName.trim() || cleanHandle,
          priceTl: proposalAmountTl,
          deliveryDays: proposalDays,
          pitchMessage: proposalPitch.trim(),
          status: "PENDING",
          createdAt: new Date().toISOString(),
        },
        ...prev,
      ]);
      setProposalPitch("");
      setProposalNotice(
        "Teklifiniz markaya başarıyla iletildi! Marka onayladığında Siparişlerim sekmesinde görünecektir."
      );
    } catch {
      setProposalError("Teklif gönderilirken bağlantı hatası oluştu.");
    } finally {
      setProposalBusy(false);
    }
  }

  async function handleGenerateAdvAiBrief(e: React.FormEvent) {
    e.preventDefault();
    if (!advBrandName.trim() || !advWebsite.trim() || !advBriefDesc.trim()) {
      return;
    }
    const budgetError = tlAmountError(
      advBudgetTl,
      "Kampanya bütçesi",
      MIN_CAMPAIGN_BUDGET_TL
    );
    setAdvStatusError(budgetError ?? "");
    if (budgetError) return;
    try {
      const res = await fetch("/api/v1/campaigns/ai-draft", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          brandName: advBrandName.trim(),
          brandWebsite: advWebsite.trim(),
          productDescription: advBriefDesc.trim(),
          budgetMinorUnits: Math.round(advBudgetTl * 100),
          locale: "tr",
        }),
      });
      const data = await res.json();
      if (res.ok) setAdvAiResult(data);
    } catch {
      // ignore
    }
  }

  async function handlePublishMemberAsCreator(
    member: RegisteredMemberItem,
    placement?: { citySlug: string; categorySlug: string }
  ): Promise<boolean> {
    const rawBase =
      member.socialHandle ||
      member.displayName ||
      (member.email.split("@")[0] ?? member.uid);
    const cleanUsername =
      slugifyTurkishUsername(rawBase).slice(0, 40) ||
      `creator-${member.uid.slice(0, 8).toLowerCase()}`;

    const existingCreator = adminCreators.find((c) => c.id === member.uid);
    const cityObj =
      (placement?.citySlug
        ? INITIAL_CITIES.find((c) => c.slug === placement.citySlug)
        : undefined) ||
      INITIAL_CITIES.find((c) => c.slug === member.citySlug) ||
      INITIAL_CITIES.find((c) => c.nameTr === existingCreator?.city);
    const catObj =
      (placement?.categorySlug
        ? INITIAL_CATEGORIES.find((c) => c.slugTr === placement.categorySlug)
        : undefined) ||
      INITIAL_CATEGORIES.find((c) => c.slugTr === member.primaryCategory) ||
      INITIAL_CATEGORIES.find((c) => c.nameTr === existingCreator?.category);
    if (!cityObj || !catObj) {
      setPendingPublishMember(member);
      setPendingPublishCitySlug(cityObj?.slug || "");
      setPendingPublishCatSlug(catObj?.slugTr || "");
      return false;
    }
    const cityNameTr = cityObj.nameTr;
    const citySlug = cityObj.slug;
    const catSlug = catObj.slugTr;
    const catName = catObj.nameTr;
    const platform: RealCreatorItem["platform"] =
      existingCreator?.platform ||
      (member.creatorMode === "UGC_ONLY" ? "UGC" : "INSTAGRAM");
    const resolvedUsername = existingCreator?.username || cleanUsername;
    const cleanSocial = member.socialHandle.trim().replace(/^@/, "");

    const newItem: RealCreatorItem = {
      id: member.uid,
      name: existingCreator?.name || member.displayName || resolvedUsername,
      handle: existingCreator?.handle || `@${resolvedUsername}`,
      username: resolvedUsername,
      city: cityNameTr,
      category: catName,
      platform,
      ...(existingCreator?.platforms
        ? { platforms: existingCreator.platforms }
        : {}),
      followers: existingCreator?.followers ?? 0,
      erPercent: existingCreator?.erPercent ?? 0,
      isLeader: existingCreator?.isLeader ?? false,
      ...(existingCreator?.socialVerified
        ? { socialVerified: existingCreator.socialVerified }
        : {}),
      email: member.email || existingCreator?.email || "",
      phone: member.phone || existingCreator?.phone || "",
      socialUrl:
        existingCreator?.socialUrl ||
        (cleanSocial
          ? `https://www.instagram.com/${cleanSocial}/`
          : `https://www.instagram.com/${resolvedUsername}/`),
      ...(existingCreator?.socialLinks
        ? { socialLinks: existingCreator.socialLinks }
        : {}),
      status: "APPROVED",
    };

    if (!(await postAdminWorkspace({
      action: "UPSERT_CREATOR",
      creator: {
        id: newItem.id,
        displayName: newItem.name,
        username: newItem.username,
        socialProfileUrl: newItem.socialUrl,
        citySlug,
        cityNameTr,
        categorySlugs: [catSlug],
        platforms: existingCreator?.platforms || [platform],
        primaryPlatform: platform,
        totalFollowers: newItem.followers,
        averageEngagementRate: newItem.erPercent,
        startingPriceMinorUnits: 0,
        headlineTr: `${cityNameTr} ${catName} İçerik Üreticisi`,
        bioTr: `${newItem.name} (@${newItem.username}), ${cityNameTr} merkezli onaylı içerik üreticisi.`,
        avatarUrl: buildInitialsAvatarDataUri(newItem.name),
        offersUgc: member.creatorMode !== "INFLUENCER_ONLY",
        isInfluencerLeader: newItem.isLeader,
        status: "APPROVED",
      },
    })).ok) return false;
    setAdminCreators((prev) =>
      prev.some((c) => c.id === newItem.id)
        ? prev.map((c) =>
            c.id === newItem.id
              ? {
                  ...c,
                  city: c.city || cityNameTr,
                  category: c.category || catName,
                  status: "APPROVED",
                }
              : c
          )
        : [newItem, ...prev]
    );
    setRegisteredMembers((prev) =>
      prev.map((m) =>
        m.uid === member.uid
          ? {
              ...m,
              citySlug: m.citySlug || citySlug,
              primaryCategory: m.primaryCategory || catSlug,
            }
          : m
      )
    );
    if (member.email) {
      if (!(await postAdminWorkspace({
        action: "UPSERT_CREATOR_EMAIL",
        creatorId: newItem.id,
        privateEmail: member.email,
        ...(member.phone ? { privatePhone: member.phone } : {}),
      })).ok) return false;
    } else if (member.phone) {
      if (!(await postAdminWorkspace({
        action: "UPSERT_CREATOR_PHONE",
        creatorId: newItem.id,
        privatePhone: member.phone,
      })).ok) return false;
    }
    pushLog(`${newItem.name} (@${newItem.username}) canlı vitrine alındı.`);
    return true;
  }

  async function handleConfirmPendingPublish(
    e: React.FormEvent<HTMLFormElement>
  ) {
    e.preventDefault();
    if (!pendingPublishMember || !pendingPublishCitySlug || !pendingPublishCatSlug) {
      return;
    }
    setPendingPublishBusy(true);
    try {
      const ok = await handlePublishMemberAsCreator(pendingPublishMember, {
        citySlug: pendingPublishCitySlug,
        categorySlug: pendingPublishCatSlug,
      });
      if (ok) {
        setPendingPublishMember(null);
        setPendingPublishCitySlug("");
        setPendingPublishCatSlug("");
      }
    } finally {
      setPendingPublishBusy(false);
    }
  }

  async function handleDeleteMember(uid: string) {
    if (deletingMemberUids.current.has(uid)) return;
    deletingMemberUids.current.add(uid);
    const target = registeredMembers.find((m) => m.uid === uid);
    try {
      if (!(await postAdminWorkspace({ action: "DELETE_USER", userId: uid })).ok) return;
      setRegisteredMembers((prev) => prev.filter((m) => m.uid !== uid));
      setAdminCreators((prev) => prev.filter((c) => c.id !== uid));
      setAdvertiserProfilesMap((prev) => {
        if (!(uid in prev)) return prev;
        const next = { ...prev };
        delete next[uid];
        return next;
      });
      pushLog(`${target?.displayName || target?.email || uid} üye kaydı silindi.`);
      if (user && verifiedAdmin) {
        void syncRemoteWorkspace(user);
      }
    } finally {
      deletingMemberUids.current.delete(uid);
    }
  }

  async function handleManualRefresh() {
    if (!user) return;
    if (verifiedAdmin) {
      await syncRemoteWorkspace(user);
      pushLog("Canlı Firestore verileri güncellendi.");
    } else {
      await syncUserFirestoreWorkspace(user);
    }
  }

  const activeOrdersForTotals = ledgerOrders.filter(
    (o) => o.state !== "CANCELLED" && o.state !== "REFUNDED"
  );
  const totalLedgerGrossMinor = activeOrdersForTotals.reduce(
    (acc, o) => acc + o.grossTl * 100,
    0
  );
  const totalLedgerBreakdown = safeCommissionBreakdown(totalLedgerGrossMinor);
  const completedCreatorPayoutMinor = activeOrdersForTotals
    .filter((o) => o.state === "COMPLETED" || o.state === "PAYOUT_COMPLETED")
    .reduce(
      (acc, o) =>
        acc + safeCommissionBreakdown(o.grossTl * 100).creatorNetPayoutMinorUnits,
      0
    );
  const paidEscrowGrossMinor = activeOrdersForTotals
    .filter((o) => o.state === "PAID")
    .reduce((acc, o) => acc + o.grossTl * 100, 0);
  const paidEscrowCreatorMinor = activeOrdersForTotals
    .filter((o) => o.state === "PAID")
    .reduce(
      (acc, o) =>
        acc + safeCommissionBreakdown(o.grossTl * 100).creatorNetPayoutMinorUnits,
      0
    );

  const channelBreakdown = useMemo(() => {
    const total = Math.max(adminCreators.length, 1);
    const counts = {
      INSTAGRAM: adminCreators.filter((c) => c.platform === "INSTAGRAM").length,
      TIKTOK: adminCreators.filter((c) => c.platform === "TIKTOK").length,
      UGC: adminCreators.filter((c) => c.platform === "UGC").length,
      YOUTUBE: adminCreators.filter((c) => c.platform === "YOUTUBE").length,
    };
    return {
      INSTAGRAM: {
        count: counts.INSTAGRAM,
        pct: Math.round((counts.INSTAGRAM / total) * 100),
      },
      TIKTOK: {
        count: counts.TIKTOK,
        pct: Math.round((counts.TIKTOK / total) * 100),
      },
      UGC: { count: counts.UGC, pct: Math.round((counts.UGC / total) * 100) },
      YOUTUBE: {
        count: counts.YOUTUBE,
        pct: Math.round((counts.YOUTUBE / total) * 100),
      },
    };
  }, [adminCreators]);

  const filteredLedgerOrders =
    ledgerFilter === "ALL"
      ? ledgerOrders
      : ledgerFilter === "DISPUTED_OR_REFUND"
        ? ledgerOrders.filter(
            (o) =>
              o.rawStatus === "DISPUTED" || o.rawStatus === "REFUND_PENDING"
          )
        : ledgerFilter === "CLOSED"
          ? ledgerOrders.filter(
              (o) => o.state === "CANCELLED" || o.state === "REFUNDED"
            )
          : ledgerOrders.filter((o) => o.state === ledgerFilter);

  const activeEmail = user?.email || null;

  if (checking) {
    return (
      <main className="grid min-h-[65vh] place-items-center px-4">
        <p className="text-sm font-semibold text-slate-600" role="status">
          Yönetim paneli yükleniyor…
        </p>
      </main>
    );
  }

  // Strict client gate for Admin route: require verified Firebase Auth token!
  if (role === "ADMIN" && !verifiedAdmin) {
    return (
      <main className="mx-auto grid min-h-[70vh] max-w-xl place-items-center px-4 py-12">
        <div className="w-full rounded-3xl border border-slate-200 bg-white p-8 text-center shadow-xl">
          <div className="mx-auto grid size-14 place-items-center rounded-2xl bg-slate-950 text-amber-300">
            <Lock size={26} />
          </div>
          <span className="mt-4 inline-flex items-center gap-1.5 rounded-full bg-amber-100 px-3 py-1 text-xs font-extrabold text-amber-900">
            <ShieldCheck size={14} />
            Firebase Auth Süperadmin Doğrulaması
          </span>
          <h1 className="mt-3 text-2xl font-black text-slate-950">
            Yönetici Oturumu Doğrulanmalı
          </h1>
          <p className="mt-2 text-sm leading-relaxed text-slate-600">
            Bu panel yalnızca doğrulanmış{" "}
            <strong>yetkili Süperadmin</strong> Google hesapları ile
            erişilebilir. Maliyet, dekont ve influencer yönetim araçlarını
            açmak için Google hesabınızla doğrulama yapın.
          </p>

          <div className="mt-6 flex flex-col gap-3">
            <button
              type="button"
              disabled={authBusy}
              onClick={handleGoogleSuperAdminLogin}
              className="flex min-h-12 w-full items-center justify-center gap-2 rounded-xl bg-slate-950 px-5 text-sm font-black text-white shadow-sm hover:bg-indigo-950 disabled:opacity-60"
            >
              <Crown size={17} className="text-amber-300" />
              {authBusy
                ? "Doğrulanıyor..."
                : "Google ile Süperadmin Girişi Yap"}
            </button>
            <Link
              href={`/${locale}/giris`}
              className="rounded-xl border border-slate-300 px-4 py-2.5 text-xs font-bold text-slate-700 hover:bg-slate-50"
            >
              Giriş Sayfasına Dön →
            </Link>
          </div>

          {authError ? (
            <p
              role="alert"
              className="mt-4 rounded-xl border border-red-200 bg-red-50 p-3 text-xs font-semibold text-red-800"
            >
              {authError}
            </p>
          ) : null}
        </div>
      </main>
    );
  }

  if (role !== "ADMIN" && !user) {
    if (role === "ADVERTISER") {
      // Rendered only after the client auth check, so `window` is available.
      const returnPath = safeAdvertiserReturnPath(
        `${window.location.pathname}${window.location.search}`,
        locale
      );
      return (
        <main className="mx-auto grid min-h-[75vh] max-w-2xl place-items-center px-4 py-10">
          <div className="w-full rounded-3xl border border-indigo-200 bg-white p-7 shadow-xl sm:p-9">
            <span className="inline-flex items-center gap-1.5 rounded-full bg-indigo-50 px-3 py-1 text-xs font-extrabold text-indigo-800">
              <Sparkles size={13} />
              30 Saniyede Ücretsiz Brief &amp; İş Birliği
            </span>
            <h1 className="mt-3 text-2xl font-black text-slate-950 sm:text-3xl">
              Marka Talebinizi Hemen Hazırlayın
            </h1>
            <p className="mt-1.5 text-sm text-slate-600">
              Bilgilerinizi şimdiden yazın; tek tıkla Google hesabınızla bağlandığınız anda taslağınız kaybolmadan doğrudan ödeme ve teklif paneline aktarılır.
            </p>

            {selectedServiceDraft ? (
              <div className="mt-4 rounded-2xl border border-emerald-200 bg-emerald-50/70 p-4 text-xs">
                <p className="font-bold text-emerald-900">
                  Seçilen Paket: @{selectedServiceDraft.creatorUsername}
                </p>
                <p className="mt-0.5 text-sm font-black text-slate-950">
                  {selectedServiceDraft.serviceTitle} —{" "}
                  {selectedServiceDraft.priceTl.toLocaleString("tr-TR")} TL
                </p>
              </div>
            ) : advFundingModel === "PREPAID" && advBriefDesc ? (
              <div className="mt-4 rounded-2xl border border-indigo-200 bg-indigo-50/60 p-4 text-xs">
                <p className="font-bold text-indigo-900">
                  Seçilen Hazır Bütçe Paketi ({advBudgetTl.toLocaleString("tr-TR")} TL)
                </p>
                <p className="mt-0.5 text-slate-700">{advBriefDesc}</p>
              </div>
            ) : null}

            <div className="mt-5 space-y-3 text-xs">
              <div>
                <label className="block font-bold text-slate-800">
                  Marka / İşletme Adı
                </label>
                <input
                  type="text"
                  value={advBrandName}
                  onChange={(e) => setAdvBrandName(e.target.value)}
                  placeholder="Örn: Parfüm Evi / Anadolu Kozmetik"
                  className="mt-1 w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm"
                />
              </div>
              <div>
                <label className="block font-bold text-slate-800">
                  Web Sitesi veya Instagram (Opsiyonel)
                </label>
                <input
                  type="text"
                  value={advWebsite}
                  onChange={(e) => setAdvWebsite(e.target.value)}
                  placeholder="https://markaniz.com"
                  className="mt-1 w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm"
                />
              </div>
              {!selectedServiceDraft ? (
                <div>
                  <label className="block font-bold text-slate-800">
                    Kısa Brief / Hedefiniz
                  </label>
                  <textarea
                    rows={3}
                    value={advBriefDesc}
                    onChange={(e) => setAdvBriefDesc(e.target.value)}
                    placeholder="Örn: Yeni parfüm lansmanımız için 9:16 ürün deneyim Reels videoları arıyoruz."
                    className="mt-1 w-full rounded-xl border border-slate-300 px-3.5 py-2 text-sm"
                  />
                </div>
              ) : null}
            </div>

            {authError ? (
              <p
                role="alert"
                className="mt-3 rounded-xl border border-red-200 bg-red-50 p-3 text-xs font-semibold text-red-800"
              >
                {authError}
              </p>
            ) : null}

            <div className="mt-6 flex flex-col gap-2.5">
              <button
                type="button"
                disabled={authBusy}
                onClick={() => void handleQuickGoogleRoleLogin("ADVERTISER")}
                className="flex min-h-12 w-full items-center justify-center rounded-xl bg-indigo-600 px-5 text-sm font-black text-white shadow-sm hover:bg-indigo-700 disabled:opacity-60"
              >
                {authBusy
                  ? "Bağlanılıyor..."
                  : "Google ile Tek Tıkla Bağlan & Devam Et →"}
              </button>
              <div className="flex flex-wrap items-center justify-between gap-2 pt-1 text-xs">
                <Link
                  href={withReturnPath(`/${locale}/giris`, returnPath)}
                  onClick={savePendingAdvertiserDraft}
                  className="font-bold text-slate-600 hover:text-indigo-700"
                >
                  E-posta / Şifre ile Giriş Yap →
                </Link>
                <Link
                  href={withReturnPath(
                    `/${locale}/kayit?role=ADVERTISER`,
                    returnPath
                  )}
                  onClick={savePendingAdvertiserDraft}
                  className="font-bold text-indigo-700 hover:underline"
                >
                  Ücretsiz Marka Hesabı Aç
                </Link>
              </div>
            </div>
          </div>
        </main>
      );
    }

    return (
      <main className="mx-auto grid min-h-[70vh] max-w-xl place-items-center px-4 py-12">
        <div className="w-full rounded-3xl border border-slate-200 bg-white p-8 text-center shadow-xl">
          <div className="mx-auto grid size-14 place-items-center rounded-2xl bg-indigo-600 text-white">
            <Lock size={24} />
          </div>
          <h1 className="mt-4 text-2xl font-black text-slate-950">
            Yayıncı Paneline Erişmek İçin Giriş Yapın
          </h1>
          <p className="mt-2 text-sm leading-relaxed text-slate-600">
            Profilinizi yönetmek, hizmet paketi eklemek ve siparişlerinizi takip
            etmek için hesabınıza giriş yapın veya ücretsiz kurucu hesabınızı
            oluşturun.
          </p>
          <div className="mt-6 flex flex-col gap-3">
            <button
              type="button"
              disabled={authBusy}
              onClick={() => void handleQuickGoogleRoleLogin("CREATOR")}
              className="flex min-h-12 w-full items-center justify-center rounded-xl bg-emerald-600 px-5 text-sm font-black text-white shadow-sm hover:bg-emerald-700 disabled:opacity-60"
            >
              {authBusy ? "Bağlanılıyor..." : "Google ile Tek Tıkla Giriş Yap →"}
            </button>
            <Link
              href={`/${locale}/giris`}
              className="rounded-xl border border-slate-300 px-4 py-2.5 text-xs font-bold text-slate-700 hover:bg-slate-50"
            >
              E-posta ile Giriş Yap
            </Link>
            <Link
              href={`/${locale}/kayit?role=${role}`}
              className="text-xs font-bold text-indigo-700 hover:underline"
            >
              Ücretsiz Hesap Oluştur
            </Link>
          </div>
        </div>
      </main>
    );
  }

  const adminNavItems = [
    {
      id: "overview",
      label: "Genel Bakış",
      badge: "",
      Icon: LayoutDashboard,
    },
    {
      id: "members",
      label: "Kayıtlı Üyeler",
      badge: String(registeredMembers.length),
      Icon: UserCheck,
    },
    {
      id: "mail",
      label: "E-Posta (info@)",
      badge: unreadMailCount > 0 ? String(unreadMailCount) : "",
      Icon: Mail,
    },
    {
      id: "verifications",
      label: "Influencer Vitrini",
      badge: String(adminCreators.length),
      Icon: Users,
    },
    {
      id: "offers",
      label: "Özel Teklifler",
      badge: String(
        adminBrandOffers.filter((o) => o.status === "PENDING_ADMIN_REVIEW")
          .length
      ),
      Icon: HandCoins,
    },
    {
      id: "categories",
      label: "Kategoriler & Fiyat",
      badge: String(INITIAL_CATEGORIES.length),
      Icon: Tags,
    },
    {
      id: "ledger",
      label: "Sipariş & Muhasebe",
      badge: String(ledgerOrders.length),
      Icon: CreditCard,
    },
    {
      id: "campaigns",
      label: "Marka Kampanyaları",
      badge: String(adminCampaigns.length),
      Icon: Megaphone,
    },
    {
      id: "packages",
      label: "Hizmet Paketleri",
      badge: String(creatorServices.length),
      Icon: Package,
    },
    {
      id: "attribution",
      label: "Firmanex & UTM Ölçümü",
      badge: String(adminAttributionHits.length),
      Icon: BarChart3,
    },
    {
      id: "audit",
      label: "Denetim & Defter",
      badge: String(
        financialLedgerEntries.length + adminOrderEvents.length
      ),
      Icon: FileCheck2,
    },
    {
      id: "seo",
      label: "81 İl SEO Yönetimi",
      badge: "81",
      Icon: Globe,
    },
  ];

  const activeSectionTitle =
    activeViewRole === "ADMIN"
      ? adminNavItems.find((n) => n.id === activeTab)?.label || "Genel Bakış"
      : activeViewRole === "CREATOR"
        ? activeTab === "packages"
          ? "Hizmet Paketlerim"
          : activeTab === "delivery"
            ? "Siparişlerim & Teslim"
            : "Yayıncı Özeti & Profilim"
        : activeTab === "aibrief"
          ? "Kampanya İlan Taslağı"
          : "Marka & Kampanya Merkezi";

  const sidebarContent = (
    <div className="flex h-full flex-col bg-slate-950 text-slate-200">
      <div className="flex h-16 items-center justify-between border-b border-white/10 px-5">
        <Link
          href={`/${locale}`}
          className="flex items-center gap-3 focus:outline-none"
        >
          <img
            src="/icon-mark.png?v=2"
            alt="InfluNex"
            width={36}
            height={36}
            className="size-9 rounded-xl bg-white/10 object-contain p-1"
          />
          <div>
            <p className="text-sm font-black tracking-tight text-white">
              InfluNex
            </p>
            <p className="text-[11px] font-semibold text-emerald-400">
              {activeViewRole === "ADMIN"
                ? "Süperadmin Komuta"
                : activeViewRole === "CREATOR"
                  ? "Yayıncı Stüdyosu"
                  : "Marka Kokpiti"}
            </p>
          </div>
        </Link>
        <button
          type="button"
          onClick={() => setMobileMenuOpen(false)}
          className="rounded-lg p-1.5 text-slate-200 hover:bg-white/10 hover:text-white lg:hidden"
          aria-label="Menüyü Kapat"
        >
          <X size={18} />
        </button>
      </div>

      <nav
        aria-label="Panel menüsü"
        className="flex-1 space-y-1 overflow-y-auto px-3 py-4"
      >
        <p className="px-3 pb-1.5 text-[10px] font-bold uppercase tracking-widest text-slate-200">
          Yönetim Modülleri
        </p>

        {activeViewRole === "ADMIN" && verifiedAdmin ? (
          adminNavItems.map(({ id, label, badge, Icon }) => {
            const active = activeTab === id;
            return (
              <button
                key={id}
                type="button"
                onClick={() => {
                  setActiveTab(id);
                  setMobileMenuOpen(false);
                }}
                className={`flex w-full items-center justify-between rounded-xl px-3.5 py-2.5 text-left text-xs font-bold transition ${
                  active
                    ? "bg-indigo-600 text-white shadow-sm"
                    : "text-slate-300 hover:bg-white/5 hover:text-white"
                }`}
              >
                <span className="flex items-center gap-3">
                  <Icon size={17} />
                  {label}
                </span>
                {badge ? (
                  <span
                    className={`rounded-md px-2 py-0.5 text-[10px] font-extrabold ${
                      active
                        ? "bg-white/20 text-white"
                        : "bg-white/10 text-slate-300"
                    }`}
                  >
                    {badge}
                  </span>
                ) : null}
              </button>
            );
          })
        ) : activeViewRole === "CREATOR" ? (
          <>
            {[
              { id: "overview", label: "Özet & Profilim", badge: "", Icon: LayoutDashboard },
              {
                id: "packages",
                label: "Hizmet Paketlerim",
                badge: String(creatorServices.length),
                Icon: PlusCircle,
              },
              {
                id: "delivery",
                label: "Siparişlerim & Teslim",
                badge: String(ledgerOrders.length),
                Icon: FileCheck2,
              },
              {
                id: "campaigns",
                label: "Kampanyalar & Teklif",
                badge: String(
                  adminCampaigns.filter((c) => c.status === "OPEN").length
                ),
                Icon: Megaphone,
              },
            ].map(({ id, label, badge, Icon }) => {
              const active = activeTab === id;
              return (
                <button
                  key={id}
                  type="button"
                  onClick={() => {
                    setActiveTab(id);
                    setMobileMenuOpen(false);
                  }}
                  className={`flex w-full items-center justify-between rounded-xl px-3.5 py-2.5 text-left text-xs font-bold transition ${
                    active
                      ? "bg-emerald-600 text-white shadow-sm"
                      : "text-slate-300 hover:bg-white/5 hover:text-white"
                  }`}
                >
                  <span className="flex items-center gap-3">
                    <Icon size={17} />
                    {label}
                  </span>
                  {badge ? (
                    <span className="rounded-md bg-white/15 px-2 py-0.5 text-[10px] font-extrabold">
                      {badge}
                    </span>
                  ) : null}
                </button>
              );
            })}
            <Link
              href={`/${locale}/kampanyalar`}
              className="flex items-center gap-3 rounded-xl px-3.5 py-2.5 text-xs font-bold text-slate-300 hover:bg-white/5 hover:text-white"
            >
              <Compass size={17} />
              Açık Kampanyaları Keşfet
            </Link>
          </>
        ) : (
          <>
            <button
              type="button"
              onClick={() => {
                setActiveTab("overview");
                setMobileMenuOpen(false);
              }}
              className={`flex w-full items-center gap-3 rounded-xl px-3.5 py-2.5 text-left text-xs font-bold transition ${
                activeTab === "overview"
                  ? "bg-indigo-600 text-white shadow-sm"
                  : "text-slate-300 hover:bg-white/5 hover:text-white"
              }`}
            >
              <LayoutDashboard size={17} />
              Kampanya &amp; Sipariş Özeti
            </button>
            <button
              type="button"
              onClick={() => {
                setActiveTab("aibrief");
                setMobileMenuOpen(false);
              }}
              className={`flex w-full items-center gap-3 rounded-xl px-3.5 py-2.5 text-left text-xs font-bold transition ${
                activeTab === "aibrief"
                  ? "bg-indigo-600 text-white shadow-sm"
                  : "text-slate-300 hover:bg-white/5 hover:text-white"
              }`}
            >
              <Sparkles size={17} />
              Kampanya İlan Taslağı
            </button>
            <Link
              href={`/${locale}/influencer`}
              className="flex items-center gap-3 rounded-xl px-3.5 py-2.5 text-xs font-bold text-slate-300 hover:bg-white/5 hover:text-white"
            >
              <Compass size={17} />
              Influencer &amp; UGC Keşfet
            </Link>
          </>
        )}

        <div className="pt-5">
          <p className="px-3 pb-1.5 text-[10px] font-bold uppercase tracking-widest text-slate-200">
            Canlı Site Kısayolları
          </p>
          <div className="space-y-1">
            {[
              { href: `/${locale}`, label: "Ana Sayfaya Dön" },
              { href: `/${locale}/influencer`, label: "Influencer Vitrini" },
              { href: `/${locale}/kampanyalar`, label: "Kampanya Panosu" },
              { href: `/${locale}/influencer/turkiye`, label: "Türkiye 81 İl SEO" },
            ].map((item) => (
              <Link
                key={item.href}
                href={item.href}
                className="flex items-center justify-between rounded-xl px-3.5 py-2 text-xs font-semibold text-slate-200 hover:bg-white/10 hover:text-white"
              >
                <span>{item.label}</span>
                <ExternalLink size={13} />
              </Link>
            ))}
          </div>
        </div>
      </nav>

      <div className="border-t border-white/10 p-4">
        <div className="rounded-2xl bg-white/5 p-3">
          <div className="flex items-center justify-between gap-2">
            <span className="inline-flex items-center gap-1 text-[10px] font-extrabold uppercase tracking-wider text-amber-300">
              {verifiedAdmin ? <Crown size={12} /> : <ShieldCheck size={12} />}
              {verifiedAdmin ? "Süperadmin" : activeViewRole}
            </span>
            <span className="rounded-full bg-emerald-500/20 px-2 py-0.5 text-[10px] font-bold text-emerald-300">
              Canlı
            </span>
          </div>
          <p className="mt-1 truncate text-xs font-bold text-white">
            {user?.displayName || "Doğrulanan Kullanıcı"}
          </p>
          <p className="truncate text-[11px] text-slate-200">
            {activeEmail || "—"}
          </p>
        </div>

        <button
          type="button"
          onClick={handleSignOut}
          className="mt-2.5 flex w-full items-center justify-center gap-2 rounded-xl border border-white/10 bg-white/5 px-3 py-2 text-xs font-bold text-slate-200 transition hover:bg-red-500/20 hover:text-red-200"
        >
          <LogOut size={14} />
          Oturumu Kapat
        </button>
      </div>
    </div>
  );

  return (
    <div className="flex min-h-screen w-full bg-slate-100 text-slate-900">
      {/* Desktop Full-Height Fixed Sidebar */}
      <aside className="hidden w-72 shrink-0 lg:sticky lg:top-0 lg:block lg:h-screen">
        {sidebarContent}
      </aside>

      {/* Mobile Drawer Sidebar */}
      {mobileMenuOpen ? (
        <div className="fixed inset-0 z-50 flex lg:hidden">
          <div className="w-72 max-w-[85vw] shadow-2xl">{sidebarContent}</div>
          <button
            type="button"
            aria-label="Kapat"
            onClick={() => setMobileMenuOpen(false)}
            className="flex-1 bg-slate-950/60 backdrop-blur-xs"
          />
        </div>
      ) : null}

      {/* Main Full-Width App Workspace */}
      <div className="flex min-w-0 flex-1 flex-col">
        <header className="sticky top-0 z-30 flex min-h-16 flex-wrap items-center justify-between gap-3 border-b border-slate-200 bg-white/95 px-4 py-2.5 backdrop-blur-xs lg:px-8">
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => setMobileMenuOpen(true)}
              className="rounded-xl border border-slate-200 p-2 text-slate-700 hover:bg-slate-50 lg:hidden"
              aria-label="Panel Menüsünü Aç"
            >
              <Menu size={18} />
            </button>
            <div>
              <h1 className="text-base font-black tracking-tight text-slate-950 sm:text-lg">
                {activeSectionTitle}
              </h1>
              <p className="hidden text-[11px] font-medium text-slate-500 sm:block">
                InfluNex Canlı Yönetim • influnex-db
                {lastSyncLabel ? ` • Son eşitleme: ${lastSyncLabel}` : ""}
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {verifiedAdmin ? (
              <div className="inline-flex rounded-xl border border-slate-200 bg-slate-100 p-1 text-[11px] font-extrabold">
                {(["ADMIN", "CREATOR", "ADVERTISER"] as const).map((r) => (
                  <button
                    key={r}
                    type="button"
                    onClick={() => {
                      setActiveViewRole(r);
                      setActiveTab("overview");
                    }}
                    className={`rounded-lg px-2.5 py-1.5 transition ${
                      activeViewRole === r
                        ? r === "ADMIN"
                          ? "bg-slate-950 text-amber-300 shadow-xs"
                          : r === "CREATOR"
                            ? "bg-emerald-600 text-white shadow-xs"
                            : "bg-indigo-600 text-white shadow-xs"
                        : "text-slate-600 hover:text-slate-950"
                    }`}
                  >
                    {r === "ADMIN"
                      ? "👑 Admin"
                      : r === "CREATOR"
                        ? "Yayıncı"
                        : "Marka"}
                  </button>
                ))}
              </div>
            ) : null}

            <button
              type="button"
              onClick={handleManualRefresh}
              disabled={syncingWorkspace}
              className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-bold text-slate-700 hover:bg-slate-50 disabled:opacity-60"
            >
              <RefreshCw
                size={14}
                className={syncingWorkspace ? "animate-spin text-indigo-600" : ""}
              />
              <span className="hidden sm:inline">Yenile</span>
            </button>

            {verifiedAdmin && activeViewRole === "ADMIN" ? (
              <button
                type="button"
                onClick={handleExportLedgerCsv}
                disabled={ledgerOrders.length === 0}
                className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-600 px-3.5 py-2 text-xs font-bold text-white hover:bg-emerald-700 disabled:opacity-40"
              >
                <Download size={14} />
                <span className="hidden md:inline">Muhasebe CSV</span>
              </button>
            ) : null}
          </div>
        </header>

        <main className="w-full flex-1 p-4 sm:p-6 lg:p-8">
          <div className="mx-auto w-full max-w-[1680px] space-y-6">
            {adminNotice ? (() => {
              const isErrorNotice = adminNotice.startsWith("Hata:");
              return (
                <div
                  role={isErrorNotice ? "alert" : "status"}
                  className={`flex items-center justify-between rounded-2xl border px-4 py-3 text-xs font-bold ${
                    isErrorNotice
                      ? "border-rose-300 bg-rose-50 text-rose-950"
                      : "border-emerald-300 bg-emerald-50 text-emerald-950"
                  }`}
                >
                  <span>{isErrorNotice ? `✕ ${adminNotice}` : `✓ ${adminNotice}`}</span>
                  <button
                    type="button"
                    onClick={() => setAdminNotice("")}
                    className={`text-[11px] font-extrabold hover:underline ${
                      isErrorNotice ? "text-rose-700" : "text-emerald-700"
                    }`}
                  >
                    Kapat
                  </button>
                </div>
              );
            })() : null}

            {activeViewRole === "ADMIN" && verifiedAdmin ? (
              <>
                {activeTab === "overview" && (
                  <>
                    <div className="rounded-3xl border border-slate-800 bg-gradient-to-r from-slate-950 via-indigo-950 to-slate-950 p-6 text-white shadow-md">
                      <div className="flex flex-wrap items-start justify-between gap-4">
                        <div>
                          <div className="flex flex-wrap items-center gap-2">
                            <span className="inline-flex items-center gap-1.5 rounded-full bg-amber-400/20 px-3 py-1 text-xs font-extrabold text-amber-300 ring-1 ring-amber-400/30">
                              <Crown size={14} />
                              Süperadmin: {user?.email || "Yetkili Hesap"}
                            </span>
                            <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-500/20 px-3 py-1 text-xs font-bold text-emerald-300">
                              <Database size={13} />
                              Canlı Sistem • Gerçek Veriler
                            </span>
                          </div>
                          <h2 className="mt-2.5 text-2xl font-black tracking-tight sm:text-3xl">
                            InfluNex Komuta Merkezi
                          </h2>
                          <p className="mt-1 max-w-2xl text-xs leading-relaxed text-slate-300">
                            Kayıt olan gerçek üyeler, vitrindeki influencer&apos;lar,
                            siparişler ve marka kampanyaları tek tam ekran panelde.
                          </p>
                        </div>
                      </div>

                      <div className="mt-6 grid grid-cols-2 gap-3.5 sm:grid-cols-3 xl:grid-cols-6">
                        <button
                          type="button"
                          onClick={() => setActiveTab("members")}
                          className="rounded-2xl border border-emerald-400/30 bg-emerald-500/10 p-4 text-left transition hover:bg-emerald-500/20"
                        >
                          <span className="text-[11px] font-semibold text-emerald-200">
                            Kayıtlı Üyeler
                          </span>
                          <p className="mt-1 text-2xl font-black text-white">
                            {registeredMembers.length}
                          </p>
                          <span className="text-[11px] text-emerald-300">
                            {
                              registeredMembers.filter(
                                (m) => m.role === "CREATOR"
                              ).length
                            }{" "}
                            Influencer •{" "}
                            {
                              registeredMembers.filter(
                                (m) => m.role === "ADVERTISER"
                              ).length
                            }{" "}
                            Marka
                          </span>
                        </button>

                        <button
                          type="button"
                          onClick={() => setActiveTab("verifications")}
                          className="rounded-2xl border border-white/10 bg-white/5 p-4 text-left transition hover:bg-white/10"
                        >
                          <span className="text-[11px] font-semibold text-amber-300">
                            Vitrindeki Üretici
                          </span>
                          <p className="mt-1 text-2xl font-black text-white">
                            {adminCreators.length}
                          </p>
                          <span className="text-[11px] text-amber-300">
                            Onaylı Profil
                          </span>
                        </button>

                        <button
                          type="button"
                          onClick={() => setActiveTab("ledger")}
                          className="rounded-2xl border border-white/10 bg-white/5 p-4 text-left transition hover:bg-white/10"
                        >
                          <span className="text-[11px] font-semibold text-slate-300">
                            Gerçek İşlem Hacmi
                          </span>
                          <p className="mt-1 text-xl font-black text-white">
                            {formatMinorUnits(
                              totalLedgerBreakdown.grossAmountMinorUnits
                            )}
                          </p>
                          <span className="text-[11px] text-emerald-300">
                            {ledgerOrders.length} Sipariş
                          </span>
                        </button>

                        <div className="rounded-2xl border border-white/10 bg-white/5 p-4">
                          <span className="text-[11px] font-semibold text-emerald-300">
                            Yayıncılara Kalan
                          </span>
                          <p className="mt-1 text-xl font-black text-emerald-300">
                            {formatMinorUnits(
                              totalLedgerBreakdown.creatorNetPayoutMinorUnits
                            )}
                          </p>
                          <span className="text-[11px] text-slate-300">
                            Tamamlanan işlerden
                          </span>
                        </div>

                        <button
                          type="button"
                          onClick={() => setActiveTab("campaigns")}
                          className="rounded-2xl border border-white/10 bg-white/5 p-4 text-left transition hover:bg-white/10"
                        >
                          <span className="text-[11px] font-semibold text-cyan-300">
                            Açık Kampanyalar
                          </span>
                          <p className="mt-1 text-2xl font-black text-white">
                            {
                              adminCampaigns.filter((c) => c.status === "OPEN")
                                .length
                            }
                          </p>
                          <span className="text-[11px] text-cyan-300">
                            Aktif Marka İlanı
                          </span>
                        </button>

                        <button
                          type="button"
                          onClick={() => setActiveTab("packages")}
                          className="rounded-2xl border border-white/10 bg-white/5 p-4 text-left transition hover:bg-white/10"
                        >
                          <span className="text-[11px] font-semibold text-purple-300">
                            Hizmet Paketleri
                          </span>
                          <p className="mt-1 text-2xl font-black text-white">
                            {creatorServices.length}
                          </p>
                          <span className="text-[11px] text-purple-300">
                            {INITIAL_CITIES.length} İl •{" "}
                            {INITIAL_CATEGORIES.length} Kategori
                          </span>
                        </button>
                      </div>
                    </div>

                    {(() => {
                      const reviewOrdersCount = ledgerOrders.filter(
                        (o) => o.state === "PAYMENT_REVIEW"
                      ).length;
                      const reviewCampaignsCount = adminCampaigns.filter(
                        (c) =>
                          c.fundingModel === "PREPAID" &&
                          c.fundingStatus === "PAYMENT_REVIEW"
                      ).length;
                      const publishApprovalCount = ledgerOrders.filter(
                        (o) => o.rawStatus === "PUBLISHED"
                      ).length;
                      const payoutDueCount = ledgerOrders.filter(
                        (o) => o.state === "COMPLETED"
                      ).length;
                      const disputeRefundCount =
                        ledgerOrders.filter(
                          (o) =>
                            o.rawStatus === "DISPUTED" ||
                            o.rawStatus === "REFUND_PENDING"
                        ).length +
                        adminCampaigns.filter(
                          (c) => c.fundingStatus === "CLOSED_REFUND_PENDING"
                        ).length;
                      const prepaidCampaigns = adminCampaigns.filter(
                        (c) => c.fundingModel === "PREPAID"
                      );
                      const poolFundedTl = prepaidCampaigns.reduce(
                        (s, c) => s + Number(c.fundedTl || 0),
                        0
                      );
                      const poolAllocatedTl = prepaidCampaigns.reduce(
                        (s, c) => s + Number(c.allocatedTl || 0),
                        0
                      );
                      const poolRemainingTl = prepaidCampaigns.reduce(
                        (s, c) => s + Number(c.remainingTl || 0),
                        0
                      );
                      const pendingProposalsCount = proposals.filter(
                        (p) => p.status === "PENDING"
                      ).length;
                      const pendingBrandOffersCount = adminBrandOffers.filter(
                        (o) => o.status === "PENDING_ADMIN_REVIEW"
                      ).length;

                      return (
                        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
                          <button
                            type="button"
                            onClick={() => {
                              if (reviewOrdersCount > 0 || reviewCampaignsCount === 0) {
                                setLedgerFilter("PAYMENT_REVIEW");
                                setActiveTab("ledger");
                              } else {
                                setActiveTab("campaigns");
                              }
                            }}
                            className="rounded-3xl border border-amber-200 bg-amber-50/70 p-5 text-left transition hover:bg-amber-100/70"
                          >
                            <span className="text-xs font-bold text-amber-900">
                              Dekont & Ödeme Onayı Bekleyen
                            </span>
                            <p className="mt-1.5 text-2xl font-black text-amber-950">
                              {reviewOrdersCount + reviewCampaignsCount}
                            </p>
                            <p className="mt-1 text-[11px] text-amber-800">
                              {reviewOrdersCount} Sipariş Dekontu •{" "}
                              {reviewCampaignsCount} Ön Ödemeli Kampanya
                            </p>
                          </button>

                          <button
                            type="button"
                            onClick={() => {
                              setLedgerFilter(
                                disputeRefundCount > 0
                                  ? "DISPUTED_OR_REFUND"
                                  : payoutDueCount > 0
                                    ? "COMPLETED"
                                    : "ALL"
                              );
                              setActiveTab("ledger");
                            }}
                            className="rounded-3xl border border-indigo-200 bg-indigo-50/70 p-5 text-left transition hover:bg-indigo-100/70"
                          >
                            <span className="text-xs font-bold text-indigo-900">
                              Teslim / %85 Ödeme / İtiraz Kuyruğu
                            </span>
                            <p className="mt-1.5 text-2xl font-black text-indigo-950">
                              {publishApprovalCount +
                                payoutDueCount +
                                disputeRefundCount}
                            </p>
                            <p className="mt-1 text-[11px] text-indigo-800">
                              {publishApprovalCount} Yayın Onayı • {payoutDueCount}{" "}
                              Hakediş • {disputeRefundCount} Uyuşmazlık/İade
                            </p>
                          </button>

                          <button
                            type="button"
                            onClick={() => setActiveTab("campaigns")}
                            className="rounded-3xl border border-emerald-200 bg-emerald-50/70 p-5 text-left transition hover:bg-emerald-100/70"
                          >
                            <span className="text-xs font-bold text-emerald-900">
                              Ön Ödemeli Kampanya Havuzu
                            </span>
                            <p className="mt-1.5 text-xl font-black text-emerald-950">
                              {poolRemainingTl.toLocaleString("tr-TR")} TL Kalan
                            </p>
                            <p className="mt-1 text-[11px] text-emerald-800">
                              Fonlanan: {poolFundedTl.toLocaleString("tr-TR")} TL •
                              Tahsis: {poolAllocatedTl.toLocaleString("tr-TR")} TL
                            </p>
                          </button>

                          <button
                            type="button"
                            onClick={() =>
                              setActiveTab(
                                pendingBrandOffersCount > 0 ? "offers" : "audit"
                              )
                            }
                            className={`rounded-3xl border p-5 text-left transition ${
                              pendingBrandOffersCount > 0
                                ? "border-sky-300 bg-sky-50/80 hover:bg-sky-100/80"
                                : "border-slate-200 bg-white hover:bg-slate-50"
                            }`}
                          >
                            <span
                              className={`text-xs font-bold ${
                                pendingBrandOffersCount > 0
                                  ? "text-sky-900"
                                  : "text-slate-700"
                              }`}
                            >
                              {pendingBrandOffersCount > 0
                                ? "Onay Bekleyen Özel Teklifler"
                                : "Teklifler & Değiştirilemez Defter"}
                            </span>
                            <p
                              className={`mt-1.5 text-2xl font-black ${
                                pendingBrandOffersCount > 0
                                  ? "text-sky-950"
                                  : "text-slate-950"
                              }`}
                            >
                              {pendingBrandOffersCount > 0
                                ? `${pendingBrandOffersCount} Özel Teklif`
                                : `${proposals.length} Teklif`}
                            </p>
                            <p
                              className={`mt-1 text-[11px] ${
                                pendingBrandOffersCount > 0
                                  ? "text-sky-800"
                                  : "text-slate-600"
                              }`}
                            >
                              {pendingBrandOffersCount > 0
                                ? `${pendingProposalsCount} Kampanya Teklifi • ${financialLedgerEntries.length} Defter`
                                : `${pendingProposalsCount} Bekleyen • ${financialLedgerEntries.length} Defter • ${adminAuditLogs.length} Denetim`}
                            </p>
                          </button>
                        </div>
                      );
                    })()}

                    <div className="grid grid-cols-1 gap-6 xl:grid-cols-12">
                      {/* Latest Real Signups Card */}
                      <div className="rounded-3xl border border-slate-200 bg-white p-6 shadow-2xs xl:col-span-6">
                        <div className="flex items-center justify-between gap-2">
                          <div>
                            <span className="text-xs font-bold uppercase tracking-wider text-emerald-700">
                              Son Kayıt Olan Gerçek Üyeler
                            </span>
                            <h3 className="mt-0.5 text-lg font-black text-slate-950">
                              Yeni Üye Akışı ({registeredMembers.length})
                            </h3>
                          </div>
                          <button
                            type="button"
                            onClick={() => setActiveTab("members")}
                            className="rounded-xl border border-slate-200 px-3 py-1.5 text-xs font-bold text-indigo-700 hover:bg-indigo-50"
                          >
                            Tümünü Yönet →
                          </button>
                        </div>

                        {registeredMembers.length === 0 ? (
                          <div className="mt-4 rounded-2xl border border-dashed border-slate-200 bg-slate-50 p-6 text-xs text-slate-500">
                            Henüz kayıtlı üye bulunmuyor.
                          </div>
                        ) : (
                          <div className="mt-4 divide-y divide-slate-100">
                            {registeredMembers.slice(0, 6).map((m) => {
                              const creatorRec = adminCreators.find(
                                (c) => c.id === m.uid
                              );
                              const inShowcase = creatorRec?.status === "APPROVED";
                              return (
                                <div
                                  key={m.uid}
                                  className="flex flex-wrap items-center justify-between gap-2 py-3 text-xs"
                                >
                                  <div>
                                    <p className="font-bold text-slate-950">
                                      {m.displayName || "İsimsiz Üye"}{" "}
                                      <span
                                        className={`ml-1 rounded-full px-2 py-0.5 text-[10px] font-bold ${
                                          m.role === "CREATOR"
                                            ? "bg-emerald-100 text-emerald-800"
                                            : m.role === "ADMIN"
                                              ? "bg-amber-100 text-amber-900"
                                              : "bg-indigo-100 text-indigo-800"
                                        }`}
                                      >
                                        {m.role}
                                      </span>
                                    </p>
                                    <p className="text-[11px] text-slate-500">
                                      {m.email}
                                      {m.phone
                                        ? ` • ${formatPhoneDisplay(m.phone)}`
                                        : ""}
                                      {m.citySlug ? ` • ${m.citySlug}` : ""}
                                      {m.primaryCategory
                                        ? ` • ${m.primaryCategory}`
                                        : ""}
                                    </p>
                                  </div>
                                  {m.role === "CREATOR" && !inShowcase ? (
                                    <button
                                      type="button"
                                      onClick={() =>
                                        handlePublishMemberAsCreator(m)
                                      }
                                      className="rounded-lg bg-emerald-600 px-3 py-1.5 text-[11px] font-bold text-white hover:bg-emerald-700"
                                    >
                                      + Vitrine Al
                                    </button>
                                  ) : m.role === "CREATOR" ? (
                                    <span className="text-[11px] font-bold text-emerald-700">
                                      ✓ Vitrinde
                                    </span>
                                  ) : null}
                                </div>
                              );
                            })}
                          </div>
                        )}
                      </div>

                      {/* Channel Distribution & Quick Actions */}
                      <div className="rounded-3xl border border-slate-200 bg-white p-6 shadow-2xs xl:col-span-6">
                        <div className="flex items-center justify-between">
                          <div>
                            <span className="text-xs font-bold uppercase tracking-wider text-indigo-600">
                              Kanal Dağılımı ({adminCreators.length} Üretici)
                            </span>
                            <h3 className="mt-0.5 text-lg font-black text-slate-950">
                              Platform Dağılımı &amp; Hızlı İşlemler
                            </h3>
                          </div>
                          <TrendingUp className="text-indigo-600" size={20} />
                        </div>

                        <div className="mt-4 space-y-3 text-xs">
                          {[
                            {
                              label: "Instagram",
                              stat: channelBreakdown.INSTAGRAM,
                              bar: "bg-indigo-600",
                              text: "text-indigo-600",
                            },
                            {
                              label: "TikTok",
                              stat: channelBreakdown.TIKTOK,
                              bar: "bg-emerald-500",
                              text: "text-emerald-600",
                            },
                            {
                              label: "UGC Video",
                              stat: channelBreakdown.UGC,
                              bar: "bg-amber-500",
                              text: "text-amber-600",
                            },
                            {
                              label: "YouTube",
                              stat: channelBreakdown.YOUTUBE,
                              bar: "bg-rose-500",
                              text: "text-rose-600",
                            },
                          ].map((row) => (
                            <div key={row.label}>
                              <div className="flex justify-between font-bold text-slate-800">
                                <span>{row.label}</span>
                                <span className={row.text}>
                                  {row.stat.count} Üretici (%{row.stat.pct})
                                </span>
                              </div>
                              <div className="mt-1 h-2 w-full overflow-hidden rounded-full bg-slate-100">
                                <div
                                  className={`h-full rounded-full ${row.bar} transition-all`}
                                  style={{ width: `${row.stat.pct}%` }}
                                />
                              </div>
                            </div>
                          ))}
                        </div>

                        <div className="mt-5 grid grid-cols-2 gap-2.5 border-t border-slate-100 pt-4 sm:grid-cols-4">
                          <button
                            type="button"
                            onClick={() => setActiveTab("members")}
                            className="rounded-xl border border-slate-200 bg-slate-50 px-3 py-2.5 text-left text-xs font-bold text-slate-800 hover:border-emerald-400 hover:bg-emerald-50/50"
                          >
                            <UserCheck
                              size={15}
                              className="mb-1 text-emerald-600"
                            />
                            Üyeleri Gör
                          </button>
                          <button
                            type="button"
                            onClick={() => setActiveTab("verifications")}
                            className="rounded-xl border border-slate-200 bg-slate-50 px-3 py-2.5 text-left text-xs font-bold text-slate-800 hover:border-indigo-400 hover:bg-indigo-50/50"
                          >
                            <UserPlus
                              size={15}
                              className="mb-1 text-indigo-600"
                            />
                            + Influencer
                          </button>
                          <button
                            type="button"
                            onClick={() => setActiveTab("ledger")}
                            className="rounded-xl border border-slate-200 bg-slate-50 px-3 py-2.5 text-left text-xs font-bold text-slate-800 hover:border-emerald-400 hover:bg-emerald-50/50"
                          >
                            <CreditCard
                              size={15}
                              className="mb-1 text-emerald-600"
                            />
                            + Sipariş
                          </button>
                          <button
                            type="button"
                            onClick={() => setActiveTab("campaigns")}
                            className="rounded-xl border border-slate-200 bg-slate-50 px-3 py-2.5 text-left text-xs font-bold text-slate-800 hover:border-amber-400 hover:bg-amber-50/50"
                          >
                            <Megaphone
                              size={15}
                              className="mb-1 text-amber-600"
                            />
                            + Kampanya
                          </button>
                        </div>
                      </div>

                      {/* Session Audit Log */}
                      <div className="rounded-3xl border border-slate-200 bg-white p-6 shadow-2xs xl:col-span-12">
                        <span className="text-xs font-bold uppercase tracking-wider text-slate-500">
                          Gerçek Zamanlı Oturum Günlüğü
                        </span>
                        {activityLogs.length === 0 ? (
                          <p className="mt-2 text-xs text-slate-500">
                            Bu oturumda yaptığınız üye onayları, sipariş ve
                            kampanya işlemleri burada anlık olarak kayıt altına
                            alınır.
                          </p>
                        ) : (
                          <ul className="mt-3 grid grid-cols-1 gap-2 text-xs md:grid-cols-2 lg:grid-cols-3">
                            {activityLogs.map((item, idx) => (
                              <li
                                key={`${idx}-${item}`}
                                className="flex items-start gap-2 rounded-xl border border-slate-100 bg-slate-50 px-3 py-2 text-slate-700"
                              >
                                <CheckCircle2
                                  size={14}
                                  className="mt-0.5 shrink-0 text-emerald-600"
                                />
                                <span>{item}</span>
                              </li>
                            ))}
                          </ul>
                        )}
                      </div>
                    </div>
                  </>
                )}

                {activeTab === "members" && (
                  <AdminMembersSection
                    members={registeredMembers}
                    adminCreators={adminCreators}
                    creatorPayouts={creatorPayoutsMap}
                    advertiserProfiles={advertiserProfilesMap}
                    onPublishMemberAsCreator={handlePublishMemberAsCreator}
                    onDeleteMember={handleDeleteMember}
                  />
                )}

                {activeTab === "verifications" && (
                  <AdminCreatorsSection
                    locale={locale}
                    adminCreators={adminCreators}
                    creatorPayouts={creatorPayoutsMap}
                    creatorCommissions={creatorCommissionsMap}
                    onSaveCommission={async (creatorId, commissionBps) => {
                      const res = await postAdminWorkspace({
                        action: "SET_CREATOR_COMMISSION",
                        creatorId,
                        commissionBps,
                      });
                      if (!res.ok) return false;
                      setCreatorCommissionsMap((prev) => {
                        const next = { ...prev };
                        if (commissionBps === null) {
                          delete next[creatorId];
                        } else {
                          next[creatorId] = commissionBps;
                        }
                        return next;
                      });
                      pushLog(
                        commissionBps === null
                          ? "Komisyon oranı standart %15 olarak sıfırlandı."
                          : `Özel komisyon oranı %${(commissionBps / 100).toString().replace(".", ",")} olarak kaydedildi.`
                      );
                      return true;
                    }}
                    onSaveCategories={async (creatorId, categorySlugs) => {
                      const res = await postAdminWorkspace({
                        action: "SET_CREATOR_CATEGORIES",
                        creatorId,
                        categorySlugs,
                      });
                      if (!res.ok) return false;
                      const firstCatName =
                        INITIAL_CATEGORIES.find(
                          (c) => c.slugTr === categorySlugs[0]
                        )?.nameTr || categorySlugs[0] || "";
                      setAdminCreators((prev) =>
                        prev.map((c) =>
                          c.id === creatorId
                            ? { ...c, category: firstCatName, categorySlugs }
                            : c
                        )
                      );
                      pushLog(
                        `Influencer kategorileri güncellendi (${categorySlugs.length} kategori).`
                      );
                      return true;
                    }}
                    newCrName={newCrName}
                    setNewCrName={setNewCrName}
                    newCrHandle={newCrHandle}
                    setNewCrHandle={setNewCrHandle}
                    newCrEmail={newCrEmail}
                    setNewCrEmail={setNewCrEmail}
                    newCrCity={newCrCity}
                    setNewCrCity={setNewCrCity}
                    newCrCategory={newCrCategory}
                    setNewCrCategory={setNewCrCategory}
                    newCrPlatform={newCrPlatform}
                    setNewCrPlatform={setNewCrPlatform}
                    newCrFollowers={newCrFollowers}
                    setNewCrFollowers={setNewCrFollowers}
                    newCrIsLeader={newCrIsLeader}
                    setNewCrIsLeader={setNewCrIsLeader}
                    onAddCreator={handleAddAdminCreator}
                    onUpdateEmail={handleUpdateCreatorEmail}
                    onSaveEmail={handleSaveCreatorEmail}
                    onUpdatePhone={handleUpdateCreatorPhone}
                    onSavePhone={handleSaveCreatorPhone}
                    onToggleLeader={handleToggleCreatorLeader}
                    onToggleSocialVerified={handleToggleCreatorSocialVerified}
                    onDeleteCreator={handleDeleteCreator}
                  />
                )}

                {activeTab === "ledger" && (
                  <AdminLedgerSection
                    ledgerOrders={ledgerOrders}
                    filteredLedgerOrders={filteredLedgerOrders}
                    creatorPayouts={creatorPayoutsMap}
                    ledgerFilter={ledgerFilter}
                    setLedgerFilter={setLedgerFilter}
                    newOrdBrand={newOrdBrand}
                    setNewOrdBrand={setNewOrdBrand}
                    newOrdCreator={newOrdCreator}
                    setNewOrdCreator={setNewOrdCreator}
                    newOrdService={newOrdService}
                    setNewOrdService={setNewOrdService}
                    newOrdGrossTl={newOrdGrossTl}
                    setNewOrdGrossTl={setNewOrdGrossTl}
                    newOrdBankRef={newOrdBankRef}
                    setNewOrdBankRef={setNewOrdBankRef}
                    orderError={orderError}
                    onCreateOrder={handleCreateAdminOrder}
                    onAdvanceOrderState={handleAdvanceOrderState}
                    onDeleteOrder={handleDeleteOrder}
                    onOrderTransition={async (...args) => {
                      await handleOrderWorkflowTransition(...args);
                    }}
                    onOpenOrderContract={handleOpenOrderContract}
                    onOpenPaymentReceipt={handleOpenPaymentReceipt}
                  />
                )}

                {activeTab === "campaigns" && (
                  <AdminCampaignsSection
                    adminCampaigns={adminCampaigns}
                    proposals={proposals}
                    newCmpBrand={newCmpBrand}
                    setNewCmpBrand={setNewCmpBrand}
                    newCmpTitle={newCmpTitle}
                    setNewCmpTitle={setNewCmpTitle}
                    newCmpCity={newCmpCity}
                    setNewCmpCity={setNewCmpCity}
                    newCmpCategory={newCmpCategory}
                    setNewCmpCategory={setNewCmpCategory}
                    newCmpPlatform={newCmpPlatform}
                    setNewCmpPlatform={setNewCmpPlatform}
                    newCmpBudgetTl={newCmpBudgetTl}
                    setNewCmpBudgetTl={setNewCmpBudgetTl}
                    campaignError={campaignError}
                    onAddCampaign={handleAddAdminCampaign}
                    onToggleCampaignStatus={handleToggleCampaignStatus}
                    onDeleteCampaign={handleDeleteCampaign}
                    onCampaignFundingAction={handleCampaignFundingAction}
                    onOpenPaymentReceipt={handleOpenPaymentReceipt}
                    onAcceptProposalOrder={handleAcceptProposalOrder}
                  />
                )}

                {activeTab === "packages" && (
                  <AdminPackagesSection
                    creatorServices={creatorServices}
                    newPkgCreator={newPkgCreator}
                    setNewPkgCreator={setNewPkgCreator}
                    newPkgHandle={newPkgHandle}
                    setNewPkgHandle={setNewPkgHandle}
                    newPkgTitle={newPkgTitle}
                    setNewPkgTitle={setNewPkgTitle}
                    newPkgPlatform={newPkgPlatform}
                    setNewPkgPlatform={setNewPkgPlatform}
                    newPkgPriceTl={newPkgPriceTl}
                    setNewPkgPriceTl={setNewPkgPriceTl}
                    packageError={packageError}
                    onAddPackage={handleAddCreatorPackage}
                    onDeletePackage={handleDeleteServicePackage}
                  />
                )}

                {activeTab === "attribution" && (
                  <AdminAttributionSection
                    hits={adminAttributionHits}
                    members={registeredMembers}
                    campaigns={adminCampaigns}
                    orders={ledgerOrders}
                  />
                )}

                {activeTab === "mail" && (
                  <AdminMailSection
                    user={user}
                    contacts={registeredMembers
                      .filter((m) => Boolean(m.email))
                      .map((m) => ({
                        email: m.email,
                        name: m.displayName || m.email,
                      }))}
                    onUnreadCountChange={setUnreadMailCount}
                    pushLog={pushLog}
                  />
                )}

                {activeTab === "audit" && (
                  <AdminAuditAndLedgerSection
                    ledgerEntries={financialLedgerEntries}
                    orderEvents={adminOrderEvents}
                    auditLogs={adminAuditLogs}
                  />
                )}

                {activeTab === "seo" && (
                  <AdminSeoSection
                    locale={locale}
                    seoRegionFilter={seoRegionFilter}
                    setSeoRegionFilter={setSeoRegionFilter}
                  />
                )}

                {activeTab === "categories" && (
                  <AdminCategoriesSection
                    adminCreators={adminCreators}
                    categoryFloorPrices={categoryFloorPricesMap}
                    onSaveFloorPrice={async (
                      categorySlug,
                      minPriceMinorUnits
                    ) => {
                      const res = await postAdminWorkspace({
                        action: "SET_CATEGORY_FLOOR_PRICE",
                        categorySlug,
                        minPriceMinorUnits,
                      });
                      if (!res.ok) return false;
                      setCategoryFloorPricesMap((prev) => {
                        const next = { ...prev };
                        if (minPriceMinorUnits === 0) {
                          delete next[categorySlug];
                        } else {
                          next[categorySlug] = minPriceMinorUnits;
                        }
                        return next;
                      });
                      pushLog(
                        minPriceMinorUnits === 0
                          ? `${categorySlug} taban fiyatı kaldırıldı (serbest).`
                          : `${categorySlug} taban fiyatı ${formatMinorUnits(minPriceMinorUnits, "TRY", "tr")} olarak güncellendi.`
                      );
                      return true;
                    }}
                  />
                )}

                {activeTab === "offers" && (
                  <AdminBrandOffersSection
                    offers={adminBrandOffers}
                    onOfferAction={async (offerId, action, options) => {
                      if (!user) return false;
                      try {
                        const idToken = await user.getIdToken();
                        const res = await fetch(
                          `/api/v1/brand-offers/${offerId}/action`,
                          {
                            method: "POST",
                            headers: {
                              Authorization: `Bearer ${idToken}`,
                              "Content-Type": "application/json",
                            },
                            body: JSON.stringify({
                              action,
                              agreedPriceMinorUnits:
                                options?.agreedPriceMinorUnits,
                              note: options?.note,
                            }),
                          }
                        );
                        const data = (await res
                          .json()
                          .catch(() => ({}))) as Partial<BrandOfferRecord> & {
                          error?: string;
                        };
                        if (!res.ok) {
                          pushLog(
                            `Hata: ${data.error || "Teklif işlemi başarısız."}`
                          );
                          return false;
                        }
                        setAdminBrandOffers((prev) =>
                          prev.map((o) =>
                            o.id === offerId ? { ...o, ...data } : o
                          )
                        );
                        pushLog(
                          action === "ADMIN_APPROVE"
                            ? "Teklif onaylandı ve yayıncı onayına iletildi."
                            : "Teklif reddedildi."
                        );
                        return true;
                      } catch {
                        pushLog("Hata: Teklif sunucusuna ulaşılamadı.");
                        return false;
                      }
                    }}
                  />
                )}
              </>
            ) : null}

            {activeViewRole === "CREATOR" ? (
              <CreatorStudioView
                locale={locale}
                activeTab={activeTab}
                isAdminPreview={verifiedAdmin && !hasOwnCreatorRecord}
                creatorProfile={ownCreatorProfile}
                setCreatorProfile={setOwnCreatorProfile}
                profileSaving={profileSaving}
                profileNotice={profileNotice}
                profileError={profileError}
                onSaveProfile={handleSaveOwnCreatorProfile}
                ledgerOrders={
                  verifiedAdmin
                    ? hasOwnCreatorRecord && user
                      ? ledgerOrders.filter((o) => o.creatorId === user.uid)
                      : []
                    : ledgerOrders
                }
                creatorServices={
                  hasOwnCreatorRecord && ownCreatorProfile.username
                    ? creatorServices.filter(
                        (s) =>
                          s.creatorHandle.replace(/^@/, "").toLowerCase() ===
                          ownCreatorProfile.username.toLowerCase()
                      )
                    : creatorServices
                }
                completedCreatorPayoutMinor={completedCreatorPayoutMinor}
                paidEscrowCreatorMinor={paidEscrowCreatorMinor}
                newPkgTitle={newPkgTitle}
                setNewPkgTitle={setNewPkgTitle}
                newPkgPlatform={newPkgPlatform}
                setNewPkgPlatform={setNewPkgPlatform}
                newPkgPriceTl={newPkgPriceTl}
                setNewPkgPriceTl={setNewPkgPriceTl}
                newPkgDeliveryDays={newPkgDeliveryDays}
                setNewPkgDeliveryDays={setNewPkgDeliveryDays}
                newPkgRevisions={newPkgRevisions}
                setNewPkgRevisions={setNewPkgRevisions}
                newPkgUsage={newPkgUsage}
                setNewPkgUsage={setNewPkgUsage}
                packageError={packageError}
                selectedOrderCodeForDelivery={selectedOrderCodeForDelivery}
                setSelectedOrderCodeForDelivery={setSelectedOrderCodeForDelivery}
                creatorPublishUrl={creatorPublishUrl}
                setCreatorPublishUrl={setCreatorPublishUrl}
                creatorDeliveryMsg={creatorDeliveryMsg}
                onAddPackage={handleAddCreatorPackage}
                onDeletePackage={handleDeleteServicePackage}
                onDeliverySubmit={handleCreatorDeliverySubmit}
                onOrderTransition={async (...args) => { await handleOrderWorkflowTransition(...args); }}
                onOpenOrderContract={handleOpenOrderContract}
                openCampaigns={adminCampaigns.filter(
                  (c) => c.status === "OPEN"
                )}
                ownProposals={
                  verifiedAdmin && user
                    ? proposals.filter((p) => p.creatorId === user.uid)
                    : proposals
                }
                selectedCampaignId={selectedCampaignId}
                setSelectedCampaignId={setSelectedCampaignId}
                proposalPriceTl={proposalPriceTl}
                setProposalPriceTl={setProposalPriceTl}
                proposalDays={proposalDays}
                setProposalDays={setProposalDays}
                proposalPitch={proposalPitch}
                setProposalPitch={setProposalPitch}
                proposalBusy={proposalBusy}
                proposalNotice={proposalNotice}
                proposalError={proposalError}
                onSubmitProposal={handleSubmitCreatorProposal}
                payoutInfo={creatorPayoutInfo}
                setPayoutInfo={setCreatorPayoutInfo}
                payoutSaving={payoutSaving}
                payoutNotice={payoutNotice}
                payoutError={payoutError}
                onSavePayoutInfo={handleSaveCreatorPayoutInfo}
                onRefreshWorkspace={() => {
                  if (!user) return;
                  if (verifiedAdmin) {
                    void syncRemoteWorkspace(user);
                  } else {
                    void syncUserFirestoreWorkspace(user);
                  }
                }}
              />
            ) : null}

            {activeViewRole === "ADVERTISER" ? (
              <AdvertiserCockpitView
                locale={locale}
                activeTab={activeTab}
                isAdminPreview={verifiedAdmin}
                adminCampaigns={adminCampaigns}
                bankDetails={bankDetails}
                approvedCreators={adminCreators.filter(
                  (c) => c.status === "APPROVED"
                )}
                ledgerOrders={
                  verifiedAdmin ? activeOrdersForTotals : ledgerOrders
                }
                proposals={proposals}
                paidEscrowGrossMinor={paidEscrowGrossMinor}
                advFundingModel={advFundingModel}
                setAdvFundingModel={setAdvFundingModel}
                advDistributionMode={advDistributionMode}
                setAdvDistributionMode={setAdvDistributionMode}
                advPoolUgcEnabled={advPoolUgcEnabled}
                setAdvPoolUgcEnabled={setAdvPoolUgcEnabled}
                advPoolUgcAddonTl={advPoolUgcAddonTl}
                setAdvPoolUgcAddonTl={setAdvPoolUgcAddonTl}
                advPoolMaxSharePercent={advPoolMaxSharePercent}
                setAdvPoolMaxSharePercent={setAdvPoolMaxSharePercent}
                onDistributeCampaignPool={handleDistributeCampaignPool}
                onCampaignFundingAction={handleCampaignFundingAction}
                advBrandName={advBrandName}
                setAdvBrandName={setAdvBrandName}
                advPhone={advPhone}
                setAdvPhone={setAdvPhone}
                advContactSaving={advContactSaving}
                advContactNotice={advContactNotice}
                advContactError={advContactError}
                onSaveAdvertiserContact={handleSaveAdvertiserContact}
                advWebsite={advWebsite}
                setAdvWebsite={setAdvWebsite}
                advBriefDesc={advBriefDesc}
                setAdvBriefDesc={setAdvBriefDesc}
                advBudgetTl={advBudgetTl}
                setAdvBudgetTl={setAdvBudgetTl}
                advPlatform={advPlatform}
                setAdvPlatform={setAdvPlatform}
                advCategorySlug={advCategorySlug}
                setAdvCategorySlug={setAdvCategorySlug}
                advCampaignType={advCampaignType}
                setAdvCampaignType={setAdvCampaignType}
                advProductDetails={advProductDetails}
                setAdvProductDetails={setAdvProductDetails}
            advShipsProduct={advShipsProduct}
            setAdvShipsProduct={setAdvShipsProduct}
                advAffiliatePercent={advAffiliatePercent}
                setAdvAffiliatePercent={setAdvAffiliatePercent}
                advAiResult={advAiResult}
                advPublishing={advPublishing}
                advStatusNotice={advStatusNotice}
                advStatusError={advStatusError}
                onGenerateAiBrief={handleGenerateAdvAiBrief}
                onPublishCampaign={handlePublishAdvertiserCampaign}
                selectedServiceDraft={selectedServiceDraft}
                onClearSelectedService={() => setSelectedServiceDraft(null)}
                onCreateDirectServiceOrder={handleCreateDirectServiceOrder}
                onAcceptProposalOrder={handleAcceptProposalOrder}
                onSubmitOrderBankRef={handleSubmitOrderBankRef}
                onOpenPaymentReceipt={handleOpenPaymentReceipt}
                onOrderTransition={async (...args) => { await handleOrderWorkflowTransition(...args); }}
                onOpenOrderContract={handleOpenOrderContract}
              />
            ) : null}
          </div>
        </main>
      </div>

      {pendingPublishMember ? (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/50 p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="pending-publish-title"
        >
          <form
            onSubmit={handleConfirmPendingPublish}
            className="w-full max-w-md rounded-3xl border border-slate-200 bg-white p-6 shadow-2xl"
          >
            <h3
              id="pending-publish-title"
              className="text-lg font-black text-slate-950"
            >
              Eksik Şehir ve Kategori Bilgisi
            </h3>
            <p className="mt-1.5 text-xs leading-5 text-slate-600">
              <strong>
                {pendingPublishMember.displayName || pendingPublishMember.email}
              </strong>{" "}
              için şehir veya kategori bilgisi eksik. Vitrine almak için gerçek
              bilgileri seçin (üyenin kendi girdiği veriler değiştirilmez):
            </p>
            <div className="mt-4 space-y-3 text-xs">
              <div>
                <label
                  htmlFor="pending-publish-city"
                  className="block font-bold text-slate-700"
                >
                  Şehir
                </label>
                <select
                  id="pending-publish-city"
                  required
                  value={pendingPublishCitySlug}
                  onChange={(e) => setPendingPublishCitySlug(e.target.value)}
                  className="mt-1 w-full rounded-xl border border-slate-300 bg-white px-3 py-2.5 text-sm text-slate-900"
                >
                  <option value="">Şehir seçin...</option>
                  {INITIAL_CITIES.map((c) => (
                    <option key={c.slug} value={c.slug}>
                      {c.nameTr}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label
                  htmlFor="pending-publish-category"
                  className="block font-bold text-slate-700"
                >
                  Ana Kategori
                </label>
                <select
                  id="pending-publish-category"
                  required
                  value={pendingPublishCatSlug}
                  onChange={(e) => setPendingPublishCatSlug(e.target.value)}
                  className="mt-1 w-full rounded-xl border border-slate-300 bg-white px-3 py-2.5 text-sm text-slate-900"
                >
                  <option value="">Kategori seçin...</option>
                  {INITIAL_CATEGORIES.map((cat) => (
                    <option key={cat.slugTr} value={cat.slugTr}>
                      {cat.nameTr}
                    </option>
                  ))}
                </select>
              </div>
            </div>
            <div className="mt-5 flex items-center justify-end gap-2">
              <button
                type="button"
                disabled={pendingPublishBusy}
                onClick={() => {
                  setPendingPublishMember(null);
                  setPendingPublishCitySlug("");
                  setPendingPublishCatSlug("");
                }}
                className="rounded-xl border border-slate-300 bg-white px-4 py-2 text-xs font-bold text-slate-700 hover:bg-slate-50"
              >
                Vazgeç
              </button>
              <button
                type="submit"
                disabled={
                  pendingPublishBusy ||
                  !pendingPublishCitySlug ||
                  !pendingPublishCatSlug
                }
                className="rounded-xl bg-emerald-600 px-4 py-2 text-xs font-bold text-white hover:bg-emerald-700 disabled:opacity-50"
              >
                {pendingPublishBusy ? "Kaydediliyor..." : "Kaydet ve Vitrine Al"}
              </button>
            </div>
          </form>
        </div>
      ) : null}
    </div>
  );
}
