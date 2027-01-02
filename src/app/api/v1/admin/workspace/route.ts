import { NextResponse } from "next/server";
import { z } from "zod";
import { normalizePhoneNumber, PHONE_VALIDATION_ERROR_TR } from "@/lib/contact/phone";
import { INITIAL_CATEGORIES } from "@/lib/data/catalog";
import {
  CATEGORY_PRICING_COLLECTION,
  CATEGORY_PRICING_DOC_ID,
  invalidateCategoryPricingCache,
  normalizeFloorPriceMap,
} from "@/lib/finance/categoryPricing";
import { normalizeCommissionBpsOverride } from "@/lib/finance/creatorCommission";
import { formatIbanDisplay } from "@/lib/finance/iban";
import { isSuperAdminEmail } from "@/lib/auth/roles";
import { syncCreatorStartingPrice } from "@/lib/data/creatorServices";
import { invalidateLiveStoreCache } from "@/lib/data/liveStore";
import { submitIndexNowUrls } from "@/lib/seo/indexNow";
import { computeCreatorQualityScore } from "@/lib/seo/qualityGate";
import { resolveDiscoverySlug } from "@/lib/seo/routeRegistry";
import { getInfluNexAdminServices } from "@/lib/firebase/admin";
import {
  enforcePublicProfileDataIsolation,
  INFLUNEX_TENANT_ID,
} from "@/lib/firebase/isolation";
import { normalizeCreatorSocialLinks } from "@/lib/social/creatorSocialLinks";
import {
  allocateNextOrderCode,
  applyOrderTransition,
  checkDuplicateBankRefInFirestore,
  createOrderDocIfAbsent,
  OrderConflictError,
  OrderPersistenceError,
  patchOrderIfStatusUnchanged,
} from "@/lib/orders/repository";
import {
  recordApiMutationAudit,
  verifyApiMutationRequest,
  verifyApiTokenRequest,
} from "@/lib/security/apiGuard";
import type { OrderRecord } from "@/lib/types/domain";

export const runtime = "nodejs";

const OrderInputSchema = z.object({
  // Absent when recording a new entry: the server allocates the code.
  orderCode: z.string().min(4).max(60).optional(),
  brandName: z.string().min(1).max(120),
  creatorName: z.string().min(1).max(120),
  serviceTitle: z.string().min(1).max(200),
  grossTl: z.number().positive(),
  bankTransactionRef: z.string().min(2).max(120),
  state: z.enum([
    "PAYMENT_PENDING",
    "PAYMENT_REVIEW",
    "PAID",
    "COMPLETED",
    "PAYOUT_COMPLETED",
  ]),
  adDisclosureVerified: z.boolean(),
  publishUrl: z.string().max(500).optional(),
  createdAt: z.string().max(80),
});

const CreatorInputSchema = z.object({
  id: z.string().min(3).max(128),
  displayName: z.string().trim().min(2).max(120),
  username: z.string().regex(/^[a-z0-9-]+$/).min(3).max(60),
  socialProfileUrl: z.string().url().optional(),
  socialLinks: z
    .object({
      INSTAGRAM: z.string().url().optional(),
      TIKTOK: z.string().url().optional(),
      YOUTUBE: z.string().url().optional(),
    })
    .optional(),
  citySlug: z.string().regex(/^[a-z0-9-]+$/),
  cityNameTr: z.string().min(2).max(60),
  categorySlugs: z.array(z.string().min(2).max(60)).min(1),
  platforms: z.array(z.enum(["INSTAGRAM", "TIKTOK", "YOUTUBE", "UGC"])).min(1),
  primaryPlatform: z.enum(["INSTAGRAM", "TIKTOK", "YOUTUBE", "UGC"]),
  totalFollowers: z.number().int().min(0),
  averageEngagementRate: z.number().min(0).max(100),
  startingPriceMinorUnits: z.number().int().min(0),
  headlineTr: z.string().trim().min(5).max(180),
  headlineEn: z.string().trim().min(5).max(180).optional(),
  bioTr: z.string().trim().min(10).max(1500),
  bioEn: z.string().trim().min(10).max(1500).optional(),
  avatarUrl: z.string().min(5).max(200_000),
  offersUgc: z.boolean(),
  isInfluencerLeader: z.boolean().optional(),
  status: z.enum(["DRAFT", "PENDING_REVIEW", "APPROVED", "SUSPENDED"]),
});

const CampaignInputSchema = z.object({
  id: z.string().min(3).max(128),
  title: z.string().trim().min(4).max(160),
  brandName: z.string().trim().min(2).max(120),
  description: z.string().trim().min(10).max(3000).optional(),
  requestedPlatforms: z
    .array(z.enum(["INSTAGRAM", "TIKTOK", "YOUTUBE", "UGC"]))
    .min(1),
  requestedContentType: z.string().trim().min(2).max(140),
  categorySlug: z.string().regex(/^[a-z0-9-]+$/).optional(),
  budgetMinorUnits: z.number().int().min(50_000).max(500_000_000),
  deliveryDeadline: z.string().min(4).max(80).optional(),
  status: z.enum(["OPEN", "IN_REVIEW", "CLOSED"]),
});

const ServiceInputSchema = z.object({
  id: z.string().min(3).max(128),
  creatorId: z.string().min(3).max(128),
  creatorUsername: z.string().regex(/^[a-z0-9-]+$/).min(3).max(60),
  titleTr: z.string().trim().min(4).max(140),
  titleEn: z.string().trim().min(4).max(140).optional(),
  serviceTypeSlug: z.string().regex(/^[a-z0-9-]+$/),
  platform: z.enum(["INSTAGRAM", "TIKTOK", "YOUTUBE", "UGC"]),
  descriptionTr: z.string().trim().min(10).max(1500),
  priceMinorUnits: z.number().int().min(10_000).max(500_000_000),
  deliveryDays: z.number().int().min(1).max(60),
  revisionCount: z.number().int().min(0).max(10),
  usageRightsTr: z.string().trim().min(4).max(400),
  paidAdsReuseAllowed: z.boolean(),
  isUgcService: z.boolean(),
  isActive: z.boolean(),
});

const WorkspaceMutationSchema = z.object({
  action: z.enum([
    "UPSERT_ORDER",
    "DELETE_ORDER",
    "UPSERT_CREATOR",
    "SET_CREATOR_LEADER",
    "SET_CREATOR_SOCIAL_VERIFIED",
    "SET_CREATOR_COMMISSION",
    "SET_CREATOR_CATEGORIES",
    "SET_CATEGORY_FLOOR_PRICE",
    "UPSERT_CREATOR_EMAIL",
    "UPSERT_CREATOR_PHONE",
    "DELETE_CREATOR",
    "UPSERT_CAMPAIGN",
    "DELETE_CAMPAIGN",
    "UPSERT_SERVICE",
    "DELETE_SERVICE",
    "DELETE_USER",
  ]),
  order: OrderInputSchema.optional(),
  orderCode: z.string().min(4).max(60).optional(),
  creator: CreatorInputSchema.optional(),
  creatorId: z.string().min(3).max(128).optional(),
  isInfluencerLeader: z.boolean().optional(),
  socialVerified: z.boolean().optional(),
  commissionBps: z.number().int().min(0).max(1500).nullable().optional(),
  categorySlugs: z.array(z.string().regex(/^[a-z0-9-]+$/).min(2).max(60)).min(1).max(10).optional(),
  categorySlug: z.string().regex(/^[a-z0-9-]+$/).min(2).max(60).optional(),
  minPriceMinorUnits: z.number().int().min(0).max(500_000_000).optional(),
  privateEmail: z.string().email().max(160).or(z.literal("")).optional(),
  privatePhone: z.string().trim().max(32).or(z.literal("")).optional(),
  campaign: CampaignInputSchema.optional(),
  campaignId: z.string().min(3).max(128).optional(),
  service: ServiceInputSchema.optional(),
  serviceId: z.string().min(3).max(128).optional(),
  userId: z.string().min(3).max(128).optional(),
});

async function cancelOpenBrandOffers(
  db: ReturnType<typeof getInfluNexAdminServices>["firestore"],
  field: "creatorId" | "advertiserId",
  userId: string,
  actorUid: string,
  now: string
): Promise<number> {
  const snap = await Promise.resolve(
    db.collection("influnex_brandOffers")?.where?.(field, "==", userId)?.get?.()
  ).catch(() => null);
  let cancelledCount = 0;
  for (const offerDoc of snap?.docs || []) {
    const st = (offerDoc.data() as { status?: unknown })?.status;
    if (st === "PENDING_ADMIN_REVIEW" || st === "PENDING_CREATOR_APPROVAL") {
      await db
        .collection("influnex_brandOffers")
        .doc(offerDoc.id)
        .set(
          { status: "CANCELLED", updatedBy: actorUid, updatedAt: now },
          { merge: true }
        );
      cancelledCount += 1;
    }
  }
  return cancelledCount;
}

async function rejectCreatorPendingProposals(
  db: ReturnType<typeof getInfluNexAdminServices>["firestore"],
  creatorId: string,
  actorUid: string,
  now: string
): Promise<number> {
  const proposalsSnap = await db
    .collection("influnex_proposals")
    .where("creatorId", "==", creatorId)
    .get();
  let rejectedCount = 0;
  for (const proposalDoc of proposalsSnap.docs || []) {
    const proposalData = proposalDoc.data() as { status?: unknown };
    if (proposalData?.status === "PENDING") {
      await db
        .collection("influnex_proposals")
        .doc(proposalDoc.id)
        .set(
          { status: "REJECTED", updatedBy: actorUid, updatedAt: now },
          { merge: true }
        );
      rejectedCount += 1;
    }
  }
  return rejectedCount;
}

export async function GET(req: Request) {
  const auth = await verifyApiTokenRequest(req, { allowedRoles: ["ADMIN"] });
  if (!auth.allowed) {
    return NextResponse.json({ error: auth.error }, { status: auth.status });
  }

  try {
    const db = getInfluNexAdminServices().firestore;
    const [
      ordersSnap,
      campaignsSnap,
      creatorsSnap,
      privateCreatorsSnap,
      advertiserProfilesSnap,
      servicesSnap,
      usersSnap,
      proposalsSnap,
      ledgerSnap,
      orderEventsSnap,
      auditLogsSnap,
      brandOffersSnap,
      categoryPricingSnap,
      attributionHitsSnap,
    ] = await Promise.all([
      db.collection("influnex_orders").get(),
      db.collection("influnex_campaigns").get(),
      db.collection("influnex_publicCreatorProfiles").get(),
      db.collection("influnex_privateCreatorProfiles").get(),
      db.collection("influnex_advertiserProfiles").get(),
      db.collection("influnex_services").get(),
      db.collection("influnex_users").get(),
      db.collection("influnex_proposals").get(),
      db.collection("influnex_financialLedger").get(),
      db.collection("influnex_orderEvents").get(),
      db.collection("influnex_adminAuditLogs").get(),
      Promise.resolve(db.collection("influnex_brandOffers")?.get?.()).catch(() => null),
      Promise.resolve(
        db
          .collection(CATEGORY_PRICING_COLLECTION)
          ?.doc?.(CATEGORY_PRICING_DOC_ID)
          ?.get?.()
      ).catch(() => null),
      Promise.resolve(
        db.collection("influnex_attributionHits")?.get?.()
      ).catch(() => null),
    ]);

    const privateEmails: Record<string, string> = {};
    const privatePhones: Record<string, string> = {};
    const creatorCommissions: Record<string, number> = {};
    const privatePayouts: Record<
      string,
      {
        iban: string;
        formattedIban: string;
        bankName: string;
        bankAccountHolder: string;
        taxStatus: string;
        taxOffice: string;
        taxNumber: string;
      }
    > = {};
    for (const d of privateCreatorsSnap.docs) {
      const pdata = (d.data() as Record<string, unknown>) || {};
      const emailVal = pdata.privateEmail;
      if (typeof emailVal === "string" && emailVal.trim()) {
        privateEmails[d.id] = emailVal.trim();
      }
      const phoneVal = pdata.phone;
      if (typeof phoneVal === "string" && phoneVal.trim()) {
        privatePhones[d.id] = phoneVal.trim();
      }
      const commOverride = normalizeCommissionBpsOverride(
        pdata.commissionBpsOverride
      );
      if (commOverride !== null) {
        creatorCommissions[d.id] = commOverride;
      }
      const ibanVal = typeof pdata.iban === "string" ? pdata.iban.trim() : "";
      if (ibanVal) {
        privatePayouts[d.id] = {
          iban: ibanVal,
          formattedIban: formatIbanDisplay(ibanVal),
          bankName: typeof pdata.bankName === "string" ? pdata.bankName : "",
          bankAccountHolder:
            typeof pdata.bankAccountHolder === "string"
              ? pdata.bankAccountHolder
              : "",
          taxStatus:
            pdata.taxStatus === "COMPANY_INVOICE"
              ? "COMPANY_INVOICE"
              : "INDIVIDUAL_WITHHOLDING",
          taxOffice:
            typeof pdata.taxOffice === "string" ? pdata.taxOffice : "",
          taxNumber:
            typeof pdata.taxNumber === "string" ? pdata.taxNumber : "",
        };
      }
    }

    const advertiserPhones: Record<string, string> = {};
    const advertiserProfiles: Record<
      string,
      {
        brandName?: string;
        companyName?: string;
        website?: string;
        privateEmail?: string;
        phone?: string;
        updatedAt?: string;
      }
    > = {};
    for (const d of advertiserProfilesSnap?.docs || []) {
      const data = (d.data() || {}) as Record<string, unknown>;
      const phoneVal = data.phone;
      if (typeof phoneVal === "string" && phoneVal.trim()) {
        advertiserPhones[d.id] = phoneVal.trim();
      }
      advertiserProfiles[d.id] = {
        ...(typeof data.brandName === "string" && data.brandName.trim()
          ? { brandName: data.brandName.trim() }
          : {}),
        ...(typeof data.companyName === "string" && data.companyName.trim()
          ? { companyName: data.companyName.trim() }
          : {}),
        ...(typeof data.website === "string" && data.website.trim()
          ? { website: data.website.trim() }
          : {}),
        ...(typeof data.privateEmail === "string" && data.privateEmail.trim()
          ? { privateEmail: data.privateEmail.trim() }
          : {}),
        ...(typeof phoneVal === "string" && phoneVal.trim()
          ? { phone: phoneVal.trim() }
          : {}),
        ...(typeof data.updatedAt === "string" && data.updatedAt.trim()
          ? { updatedAt: data.updatedAt.trim() }
          : {}),
      };
    }

    const sortByCreatedDesc = (docs: Array<{ id: string; data: () => Record<string, unknown> }>) =>
      docs
        .map((d) => ({ id: d.id, ...(d.data() || {}) }))
        .sort((a, b) => {
          const aTime = String((a as Record<string, unknown>).createdAt || "");
          const bTime = String((b as Record<string, unknown>).createdAt || "");
          return bTime.localeCompare(aTime);
        });

    const proposals = sortByCreatedDesc(
      (proposalsSnap?.docs || []) as Array<{ id: string; data: () => Record<string, unknown> }>
    );
    const brandOffers = sortByCreatedDesc(
      (brandOffersSnap?.docs || []) as Array<{ id: string; data: () => Record<string, unknown> }>
    );
    const categoryFloorPrices = categoryPricingSnap?.exists
      ? normalizeFloorPriceMap(categoryPricingSnap.data()?.pricesMinorUnits)
      : {};
    const ledgerEntries = sortByCreatedDesc(
      (ledgerSnap?.docs || []) as Array<{ id: string; data: () => Record<string, unknown> }>
    );
    const orderEvents = sortByCreatedDesc(
      (orderEventsSnap?.docs || []) as Array<{ id: string; data: () => Record<string, unknown> }>
    );
    const auditLogs = sortByCreatedDesc(
      (auditLogsSnap?.docs || []) as Array<{ id: string; data: () => Record<string, unknown> }>
    ).slice(0, 200);
    const attributionHits = sortByCreatedDesc(
      (attributionHitsSnap?.docs || []) as Array<{ id: string; data: () => Record<string, unknown> }>
    ).slice(0, 500);

    const users = (usersSnap?.docs || [])
      .map((d) => {
        const raw = (d.data() || {}) as Record<string, unknown>;
        if (!privateEmails[d.id] && typeof raw.email === "string" && raw.email.trim()) {
          privateEmails[d.id] = raw.email.trim().toLowerCase();
        }
        const resolvedPhone = String(
          raw.phone || privatePhones[d.id] || advertiserPhones[d.id] || ""
        ).trim();
        return {
          uid: d.id,
          ...raw,
          ...(resolvedPhone ? { phone: resolvedPhone } : {}),
        };
      })
      .sort((a, b) => {
        const aTime = String((a as Record<string, unknown>).createdAt || "");
        const bTime = String((b as Record<string, unknown>).createdAt || "");
        return bTime.localeCompare(aTime);
      });

    return NextResponse.json({
      tenantId: INFLUNEX_TENANT_ID,
      orders: (ordersSnap?.docs || []).map((d) => ({ id: d.id, ...d.data() })),
      campaigns: (campaignsSnap?.docs || []).map((d) => ({ id: d.id, ...d.data() })),
      creators: (creatorsSnap?.docs || []).map((d) => ({ id: d.id, ...d.data() })),
      privateEmails,
      privatePhones,
      privatePayouts,
      creatorCommissions,
      categoryFloorPrices,
      brandOffers,
      advertiserPhones,
      advertiserProfiles,
      services: (servicesSnap?.docs || []).map((d) => ({ id: d.id, ...d.data() })),
      users,
      proposals,
      ledgerEntries,
      orderEvents,
      auditLogs,
      attributionHits,
    });
  } catch (error) {
    console.error("[ADMIN_WORKSPACE_GET_FAILED]", error);
    return NextResponse.json({ error: "INTERNAL_ERROR" }, { status: 500 });
  }
}

type OrderDoc = Record<string, unknown>;

/** Bookkeeping entries an admin records by hand move one step at a time. */
const MANUAL_ORDER_NEXT_STATE: Record<string, string> = {
  PAYMENT_REVIEW: "PAID",
  PAID: "COMPLETED",
  COMPLETED: "PAYOUT_COMPLETED",
};

const UNPAID_ORDER_STATUSES = ["PAYMENT_PENDING", "PAYMENT_REVIEW"];
const FUNDS_HELD_ORDER_STATUSES = [
  "PAID",
  "IN_PROGRESS",
  "CONTENT_SUBMITTED",
  "REVISION_REQUESTED",
  "CONTENT_APPROVED",
  "PUBLISHED",
  "COMPLETED",
  "PAYOUT_PENDING",
  "DISPUTED",
  "REFUND_PENDING",
];

function conflict(error: string) {
  return NextResponse.json({ error }, { status: 409 });
}

function orderStatusOf(data: OrderDoc): string {
  return String(data.status || data.state || "PAYMENT_PENDING");
}

/** A document the order state machine owns, as opposed to an admin bookkeeping entry. */
function toEngineOrder(data: OrderDoc): OrderRecord | null {
  if (!data.id || !data.snapshot || !data.advertiserId || !data.creatorId) {
    return null;
  }
  return {
    ...(data as unknown as OrderRecord),
    revisionsUsed: Number(data.revisionsUsed ?? 0),
    sponsorDisclosureTagVerified: Boolean(data.sponsorDisclosureTagVerified),
  };
}

type AdminFirestore = ReturnType<typeof getInfluNexAdminServices>["firestore"];

async function findOrderDoc(
  db: AdminFirestore,
  idOrCode: string
): Promise<{ id: string; data: OrderDoc } | null> {
  const ordersCol = db.collection("influnex_orders");
  const direct = await ordersCol.doc(idOrCode).get();
  if (direct.exists) {
    return { id: direct.id, data: (direct.data() as OrderDoc) ?? {} };
  }
  const byCode = await ordersCol.where("orderCode", "==", idOrCode).get();
  const match = byCode.docs[0];
  return match ? { id: match.id, data: (match.data() as OrderDoc) ?? {} } : null;
}

export async function POST(req: Request) {
  const guard = await verifyApiMutationRequest(req, {
    endpoint: "/api/v1/admin/workspace",
    action: "ADMIN_WORKSPACE_MUTATION",
    allowedRoles: ["ADMIN"],
    maxRequestsPerMinute: 60,
  });

  if (!guard.allowed) {
    return NextResponse.json({ error: guard.error }, { status: guard.status });
  }

  const parsed = WorkspaceMutationSchema.safeParse(
    await req.json().catch(() => null)
  );
  if (!parsed.success) {
    return NextResponse.json(
      { error: "VALIDATION_ERROR", issues: parsed.error.issues },
      { status: 400 }
    );
  }

  const audit = (action: string, metadata: Record<string, unknown>) =>
    recordApiMutationAudit({
      endpoint: "/api/v1/admin/workspace",
      actorUid: guard.actorUid,
      actorRole: guard.actorRole,
      action,
      metadata,
    });

  try {
    const services = getInfluNexAdminServices();
    const db = services.firestore;
    const now = new Date().toISOString();
    const data = parsed.data;

    if (data.action === "UPSERT_ORDER" && data.order) {
      const existing = data.order.orderCode
        ? await findOrderDoc(db, data.order.orderCode)
        : null;

      if (!existing) {
        // New bookkeeping entry. The code comes from the shared counter, never from the client.
        if (!UNPAID_ORDER_STATUSES.includes(data.order.state)) {
          return conflict(
            "Yeni sipariş kaydı yalnızca ödeme bekleyen veya dekont incelemesindeki durumda açılabilir."
          );
        }
        const bankRef = data.order.bankTransactionRef.trim().toUpperCase();
        if (await checkDuplicateBankRefInFirestore(bankRef)) {
          return conflict(
            `"${bankRef}" banka işlem referansı başka bir siparişte kullanılmış.`
          );
        }
        const orderCode = await allocateNextOrderCode();
        // Never replaces an existing record, even if a code were ever issued twice.
        await createOrderDocIfAbsent(orderCode, {
          id: orderCode,
          orderCode,
          sourceType: "ADMIN_MANUAL",
          brandName: data.order.brandName,
          creatorName: data.order.creatorName,
          serviceTitle: data.order.serviceTitle,
          grossTl: data.order.grossTl,
          bankTransactionRef: bankRef,
          status: data.order.state,
          state: data.order.state,
          adDisclosureVerified: false,
          tenantId: INFLUNEX_TENANT_ID,
          createdAt: now,
          createdBy: guard.actorUid,
          updatedBy: guard.actorUid,
          updatedAt: now,
        });
        invalidateLiveStoreCache();
        await audit("CREATE_MANUAL_ORDER", {
          orderCode,
          state: data.order.state,
          grossTl: data.order.grossTl,
        });
        return NextResponse.json({
          ok: true,
          orderCode,
          state: data.order.state,
          bankTransactionRef: bankRef,
        });
      }

      if (toEngineOrder(existing.data)) {
        return conflict(
          "Bu sipariş iş akışı adımlarıyla yönetilir; durumu doğrudan değiştirilemez."
        );
      }

      // Existing bookkeeping entry: only its state moves, and only to the next step.
      const storedState = orderStatusOf(existing.data);
      const requestedState = data.order.state;
      if (requestedState === storedState) {
        return NextResponse.json({
          ok: true,
          orderCode: data.order.orderCode,
          state: storedState,
        });
      }
      if (MANUAL_ORDER_NEXT_STATE[storedState] !== requestedState) {
        return conflict(
          `Sipariş ${storedState} durumundan ${requestedState} durumuna geçirilemez.`
        );
      }
      if (requestedState === "PAID" && !existing.data.bankTransactionRef) {
        return conflict(
          "Banka işlem referansı girilmeden ödeme onaylanamaz."
        );
      }
      if (requestedState === "PAYOUT_COMPLETED") {
        const creatorId = String(existing.data.creatorId || "").trim();
        if (creatorId) {
          const payoutSnap = await db
            .collection("influnex_privateCreatorProfiles")
            .doc(creatorId)
            .get();
          const iban = String(
            (payoutSnap.data() as { iban?: unknown } | undefined)?.iban || ""
          ).trim();
          if (!iban) {
            return conflict(
              "Yayıncı hakediş IBAN'ını kaydetmeden ödeme tamamlanamaz."
            );
          }
        }
      }
      await patchOrderIfStatusUnchanged(existing.id, storedState, {
        status: requestedState,
        state: requestedState,
        ...(requestedState === "COMPLETED" ? { adDisclosureVerified: true } : {}),
        updatedBy: guard.actorUid,
        updatedAt: now,
      });
      invalidateLiveStoreCache();
      await audit("ADVANCE_MANUAL_ORDER", {
        orderCode: data.order.orderCode,
        from: storedState,
        to: requestedState,
      });
      return NextResponse.json({
        ok: true,
        orderCode: data.order.orderCode,
        state: requestedState,
      });
    }

    if (data.action === "DELETE_ORDER" && data.orderCode) {
      const existing = await findOrderDoc(db, data.orderCode);
      if (!existing) {
        return NextResponse.json({ error: "ORDER_NOT_FOUND" }, { status: 404 });
      }
      const status = orderStatusOf(existing.data);
      if (status === "CANCELLED") {
        return NextResponse.json({ ok: true, cancelledOrderCode: data.orderCode });
      }
      // Financial records are kept. Only an unpaid order can be withdrawn, and it is cancelled, not erased.
      if (!UNPAID_ORDER_STATUSES.includes(status)) {
        return conflict(
          "Ödemesi onaylanmış bir sipariş silinemez. İade gerekiyorsa uyuşmazlık / iade adımlarını kullanın."
        );
      }
      const engineOrder = toEngineOrder(existing.data);
      if (engineOrder) {
        await applyOrderTransition(engineOrder, {
          actorId: guard.actorUid,
          actorRole: "ADMIN",
          targetStatus: "CANCELLED",
          reason: "Yönetici ödenmemiş siparişi iptal etti.",
        });
      } else {
        await patchOrderIfStatusUnchanged(existing.id, status, {
          status: "CANCELLED",
          state: "CANCELLED",
          cancelledBy: guard.actorUid,
          updatedBy: guard.actorUid,
          updatedAt: now,
        });
      }
      invalidateLiveStoreCache();
      await audit("CANCEL_ORDER", { orderCode: data.orderCode, from: status });
      return NextResponse.json({ ok: true, cancelledOrderCode: data.orderCode });
    }

    if (data.action === "UPSERT_CREATOR" && data.creator) {
      enforcePublicProfileDataIsolation(
        data.creator as unknown as Record<string, unknown>
      );
      const cleanUsername = data.creator.username.trim().toLowerCase();
      const staticTarget = resolveDiscoverySlug(cleanUsername, "tr");
      if (
        staticTarget.kind === "PLATFORM" ||
        staticTarget.kind === "COUNTRY" ||
        staticTarget.kind === "CITY" ||
        staticTarget.kind === "CATEGORY"
      ) {
        return conflict(
          `"${cleanUsername}" sistem şehir, kategori veya platform adresi olduğu için kullanıcı adı olarak seçilemez.`
        );
      }
      const existingByUsername = await db
        .collection("influnex_publicCreatorProfiles")
        .where("username", "==", cleanUsername)
        .get();
      if (existingByUsername.docs.some((d) => d.id !== data.creator!.id)) {
        return conflict(`@${cleanUsername} kullanıcı adı başka bir üreticiye aittir.`);
      }

      const normalizedSocialLinks = normalizeCreatorSocialLinks(
        data.creator.socialLinks,
        data.creator.socialProfileUrl,
        data.creator.primaryPlatform
      );
      const profileRef = db
        .collection("influnex_publicCreatorProfiles")
        .doc(data.creator.id);
      const existingSnap = await profileRef.get();

      if (existingSnap.exists) {
        // An existing profile keeps its own data; the admin only moderates it.
        // Missing city/category fields (e.g. Google sign-in drafts) may be filled without overwriting existing values.
        const existingData =
          (existingSnap.data() as Record<string, unknown>) || {};
        const existingCitySlug = String(existingData.citySlug || "").trim();
        const existingCategories = Array.isArray(existingData.categorySlugs)
          ? existingData.categorySlugs
              .map((slug) => String(slug).trim())
              .filter(Boolean)
          : [];
        const fillMissingCity =
          !existingCitySlug && Boolean(data.creator.citySlug);
        const fillMissingCategories =
          existingCategories.length === 0 &&
          data.creator.categorySlugs.length > 0;
        const existingHeadline = String(existingData.headlineTr || "").trim();
        const fillMissingHeadline =
          !existingHeadline || existingHeadline === "İçerik Üreticisi";
        const fillMissingBio = !String(existingData.bioTr || "").trim();

        await profileRef.set(
          {
            status: data.creator.status,
            ...(typeof data.creator.isInfluencerLeader === "boolean"
              ? { isInfluencerLeader: data.creator.isInfluencerLeader }
              : {}),
            ...(fillMissingCity
              ? {
                  citySlug: data.creator.citySlug,
                  cityNameTr: data.creator.cityNameTr,
                }
              : {}),
            ...(fillMissingCategories
              ? {
                  categorySlugs: data.creator.categorySlugs,
                }
              : {}),
            ...(fillMissingCity || fillMissingCategories
              ? {
                  ...(fillMissingHeadline
                    ? { headlineTr: data.creator.headlineTr }
                    : {}),
                  ...(fillMissingBio ? { bioTr: data.creator.bioTr } : {}),
                }
              : {}),
            updatedBy: guard.actorUid,
            updatedAt: now,
          },
          { merge: true }
        );
        if (fillMissingCity || fillMissingCategories) {
          await db
            .collection("influnex_users")
            .doc(data.creator.id)
            .set(
              {
                ...(fillMissingCity
                  ? { citySlug: data.creator.citySlug }
                  : {}),
                ...(fillMissingCategories
                  ? { primaryCategory: data.creator.categorySlugs[0] }
                  : {}),
                updatedAt: now,
              },
              { merge: true }
            );
        }
      } else {
        await profileRef.set({
          ...data.creator,
          username: cleanUsername,
          ...(normalizedSocialLinks ? { socialLinks: normalizedSocialLinks } : {}),
          tenantId: INFLUNEX_TENANT_ID,
          countryCode: "TR",
          spokenLanguages: ["tr"],
          // Only figures the admin actually entered count as admin-verified.
          metricVerificationSource:
            data.creator.totalFollowers > 0 ? "ADMIN_VERIFIED" : "USER_DECLARED",
          currency: "TRY",
          verifiedReviewCount: 0,
          averageRating: null,
          portfolio: [],
          verificationBadges: {
            emailVerified: false,
            phoneVerified: false,
            identityVerified: false,
            socialVerified: false,
          },
          qualityScore: computeCreatorQualityScore({
            displayName: data.creator.displayName,
            username: cleanUsername,
            citySlug: data.creator.citySlug,
            categorySlugs: data.creator.categorySlugs,
            bioTr: data.creator.bioTr,
            headlineTr: data.creator.headlineTr,
            hasSocialLink: Boolean(normalizedSocialLinks),
            totalFollowers: data.creator.totalFollowers,
            startingPriceMinorUnits: data.creator.startingPriceMinorUnits,
            isInfluencerLeader: Boolean(data.creator.isInfluencerLeader),
            offersUgc: data.creator.offersUgc,
          }),
          updatedBy: guard.actorUid,
          updatedAt: now,
        });
      }
      invalidateLiveStoreCache();
      if (data.creator.status === "APPROVED") {
        void submitIndexNowUrls([
          `/tr/influencer/${cleanUsername}`,
          `/en/creators/${cleanUsername}`,
          `/tr/influencer/${data.creator.citySlug}`,
        ]);
      }
      await audit("UPSERT_CREATOR", {
        creatorId: data.creator.id,
        username: data.creator.username,
        created: !existingSnap.exists,
      });
      return NextResponse.json({ ok: true, creatorId: data.creator.id });
    }

    if (
      data.action === "SET_CREATOR_LEADER" &&
      data.creatorId &&
      typeof data.isInfluencerLeader === "boolean"
    ) {
      const profileRef = db
        .collection("influnex_publicCreatorProfiles")
        .doc(data.creatorId);
      const existingSnap = await profileRef.get();
      if (!existingSnap.exists) {
        return NextResponse.json({ error: "CREATOR_NOT_FOUND" }, { status: 404 });
      }
      const existingData = (existingSnap.data() as Record<string, unknown>) || {};
      const badges =
        existingData.verificationBadges &&
        typeof existingData.verificationBadges === "object"
          ? (existingData.verificationBadges as Record<string, unknown>)
          : {};
      await profileRef.set(
        {
          isInfluencerLeader: data.isInfluencerLeader,
          qualityScore: computeCreatorQualityScore({
            displayName: String(existingData.displayName || ""),
            username: String(existingData.username || ""),
            citySlug: String(existingData.citySlug || ""),
            categorySlugs: Array.isArray(existingData.categorySlugs)
              ? existingData.categorySlugs.map(String)
              : [],
            bioTr: String(existingData.bioTr || ""),
            headlineTr: String(existingData.headlineTr || ""),
            hasSocialLink: Boolean(
              existingData.socialProfileUrl ||
                (existingData.socialLinks &&
                  Object.keys(existingData.socialLinks as Record<string, unknown>).length > 0)
            ),
            totalFollowers: Number(existingData.totalFollowers || 0),
            startingPriceMinorUnits: Number(existingData.startingPriceMinorUnits || 0),
            isInfluencerLeader: data.isInfluencerLeader,
            offersUgc: Boolean(existingData.offersUgc),
            verifiedCount: Object.values(badges).filter(Boolean).length,
            portfolioCount: Array.isArray(existingData.portfolio)
              ? existingData.portfolio.length
              : 0,
          }),
          updatedBy: guard.actorUid,
          updatedAt: now,
        },
        { merge: true }
      );
      invalidateLiveStoreCache();
      await audit("SET_CREATOR_LEADER", {
        creatorId: data.creatorId,
        isInfluencerLeader: data.isInfluencerLeader,
      });
      return NextResponse.json({ ok: true, creatorId: data.creatorId });
    }

    if (
      data.action === "SET_CREATOR_SOCIAL_VERIFIED" &&
      data.creatorId &&
      typeof data.socialVerified === "boolean"
    ) {
      const profileRef = db
        .collection("influnex_publicCreatorProfiles")
        .doc(data.creatorId);
      const existingSnap = await profileRef.get();
      if (!existingSnap.exists) {
        return NextResponse.json({ error: "CREATOR_NOT_FOUND" }, { status: 404 });
      }
      const existingData = (existingSnap.data() as Record<string, unknown>) || {};
      const existingBadges =
        existingData.verificationBadges &&
        typeof existingData.verificationBadges === "object"
          ? (existingData.verificationBadges as Record<string, unknown>)
          : {};
      const nextBadges = {
        ...existingBadges,
        socialVerified: data.socialVerified,
      };
      await profileRef.set(
        {
          verificationBadges: nextBadges,
          qualityScore: computeCreatorQualityScore({
            displayName: String(existingData.displayName || ""),
            username: String(existingData.username || ""),
            citySlug: String(existingData.citySlug || ""),
            categorySlugs: Array.isArray(existingData.categorySlugs)
              ? existingData.categorySlugs.map(String)
              : [],
            bioTr: String(existingData.bioTr || ""),
            headlineTr: String(existingData.headlineTr || ""),
            hasSocialLink: Boolean(
              existingData.socialProfileUrl ||
                (existingData.socialLinks &&
                  Object.keys(existingData.socialLinks as Record<string, unknown>).length > 0)
            ),
            totalFollowers: Number(existingData.totalFollowers || 0),
            startingPriceMinorUnits: Number(existingData.startingPriceMinorUnits || 0),
            isInfluencerLeader: Boolean(existingData.isInfluencerLeader),
            offersUgc: Boolean(existingData.offersUgc),
            verifiedCount: Object.values(nextBadges).filter(Boolean).length,
            portfolioCount: Array.isArray(existingData.portfolio)
              ? existingData.portfolio.length
              : 0,
          }),
          updatedBy: guard.actorUid,
          updatedAt: now,
        },
        { merge: true }
      );
      invalidateLiveStoreCache();
      await audit("SET_CREATOR_SOCIAL_VERIFIED", {
        creatorId: data.creatorId,
        socialVerified: data.socialVerified,
      });
      return NextResponse.json({ ok: true, creatorId: data.creatorId });
    }

    if (data.action === "UPSERT_CREATOR_EMAIL" && data.creatorId) {
      const rawPhone = (data.privatePhone || "").trim();
      const normalizedPhone = rawPhone ? normalizePhoneNumber(rawPhone) : null;
      if (rawPhone && !normalizedPhone) {
        return NextResponse.json(
          { error: PHONE_VALIDATION_ERROR_TR },
          { status: 400 }
        );
      }
      await db
        .collection("influnex_privateCreatorProfiles")
        .doc(data.creatorId)
        .set(
          {
            creatorId: data.creatorId,
            tenantId: INFLUNEX_TENANT_ID,
            privateEmail: (data.privateEmail || "").trim().toLowerCase(),
            ...(normalizedPhone ? { phone: normalizedPhone } : {}),
            updatedBy: guard.actorUid,
            updatedAt: now,
          },
          { merge: true }
        );
      invalidateLiveStoreCache();
      await audit("UPSERT_CREATOR_EMAIL", { creatorId: data.creatorId });
      return NextResponse.json({ ok: true, creatorId: data.creatorId });
    }

    if (data.action === "UPSERT_CREATOR_PHONE" && data.creatorId) {
      const rawPhone = (data.privatePhone || "").trim();
      const normalizedPhone = rawPhone ? normalizePhoneNumber(rawPhone) : "";
      if (rawPhone && !normalizedPhone) {
        return NextResponse.json(
          { error: PHONE_VALIDATION_ERROR_TR },
          { status: 400 }
        );
      }
      await db
        .collection("influnex_privateCreatorProfiles")
        .doc(data.creatorId)
        .set(
          {
            creatorId: data.creatorId,
            tenantId: INFLUNEX_TENANT_ID,
            phone: normalizedPhone,
            updatedBy: guard.actorUid,
            updatedAt: now,
          },
          { merge: true }
        );
      invalidateLiveStoreCache();
      await audit("UPSERT_CREATOR_PHONE", {
        creatorId: data.creatorId,
        hasPhone: Boolean(normalizedPhone),
      });
      return NextResponse.json({ ok: true, creatorId: data.creatorId });
    }

    if (data.action === "DELETE_CREATOR" && data.creatorId) {
      const creatorOrdersSnap = await db
        .collection("influnex_orders")
        .where("creatorId", "==", data.creatorId)
        .get();
      const openCreatorOrder = creatorOrdersSnap.docs.find((d) => {
        const st = orderStatusOf(d.data() as OrderDoc);
        return st === "PAYMENT_REVIEW" || FUNDS_HELD_ORDER_STATUSES.includes(st);
      });
      if (openCreatorOrder) {
        return conflict(
          "Bu yayıncının aktif veya ödeme incelemesindeki siparişi bulunuyor; önce sipariş sonuçlandırılmalı."
        );
      }

      await db
        .collection("influnex_publicCreatorProfiles")
        .doc(data.creatorId)
        .delete();
      // Packages of a removed profile must not stay on service listings.
      const ownedServices = await db
        .collection("influnex_services")
        .where("creatorId", "==", data.creatorId)
        .get();
      for (const serviceDoc of ownedServices.docs) {
        await db.collection("influnex_services").doc(serviceDoc.id).delete();
      }
      const rejectedProposals = await rejectCreatorPendingProposals(
        db,
        data.creatorId,
        guard.actorUid,
        now
      );
      const cancelledOffers = await cancelOpenBrandOffers(
        db,
        "creatorId",
        data.creatorId,
        guard.actorUid,
        now
      );
      invalidateLiveStoreCache();
      await audit("DELETE_CREATOR", {
        creatorId: data.creatorId,
        deletedServices: ownedServices.docs.length,
        rejectedProposals,
        cancelledOffers,
      });
      return NextResponse.json({ ok: true, deletedCreatorId: data.creatorId });
    }

    if (data.action === "UPSERT_CAMPAIGN" && data.campaign) {
      const campaignRef = db
        .collection("influnex_campaigns")
        .doc(data.campaign.id);
      const existingSnap = await campaignRef.get();
      const existingAdvertiserId = existingSnap.exists
        ? (existingSnap.data() as { advertiserId?: unknown } | undefined)
            ?.advertiserId
        : undefined;
      await campaignRef.set(
        {
          ...data.campaign,
          tenantId: INFLUNEX_TENANT_ID,
          // Editing a brand's campaign must not hand it over to the admin.
          advertiserId:
            typeof existingAdvertiserId === "string" && existingAdvertiserId
              ? existingAdvertiserId
              : guard.actorUid,
          currency: "TRY",
          targetCountryCode: "TR",
          ...(existingSnap.exists ? {} : { createdAt: now }),
          updatedBy: guard.actorUid,
          updatedAt: now,
        },
        { merge: true }
      );
      invalidateLiveStoreCache();
      await audit("UPSERT_CAMPAIGN", {
        campaignId: data.campaign.id,
        status: data.campaign.status,
      });
      return NextResponse.json({ ok: true, campaignId: data.campaign.id });
    }

    if (data.action === "DELETE_CAMPAIGN" && data.campaignId) {
      const cmpSnap = await db
        .collection("influnex_campaigns")
        .doc(data.campaignId)
        .get();
      if (cmpSnap.exists) {
        const cmpData = (cmpSnap.data() || {}) as {
          fundingModel?: unknown;
          fundingStatus?: unknown;
          remainingAmountMinorUnits?: unknown;
        };
        if (
          cmpData.fundingModel === "PREPAID" &&
          (Number(cmpData.remainingAmountMinorUnits ?? 0) > 0 ||
            cmpData.fundingStatus === "FUNDED" ||
            cmpData.fundingStatus === "PAYMENT_REVIEW" ||
            cmpData.fundingStatus === "CLOSED_REFUND_PENDING")
        ) {
          return conflict(
            "Ön ödemeli ve bakiyesi/incelemesi süren kampanya silinemez; önce bütçe kapatılıp iade edilmelidir."
          );
        }
      }
      const linkedOrders = await db
        .collection("influnex_orders")
        .where("campaignId", "==", data.campaignId)
        .get();
      const activeLinkedOrder = linkedOrders.docs.find((d) => {
        const st = orderStatusOf(d.data() as OrderDoc);
        return st === "PAYMENT_REVIEW" || FUNDS_HELD_ORDER_STATUSES.includes(st);
      });
      if (activeLinkedOrder) {
        return conflict(
          "Bu kampanyaya bağlı aktif/ödemesi incelenen sipariş var; kampanya silinemez."
        );
      }
      await db.collection("influnex_campaigns").doc(data.campaignId).delete();
      invalidateLiveStoreCache();
      await audit("DELETE_CAMPAIGN", { campaignId: data.campaignId });
      return NextResponse.json({ ok: true, deletedCampaignId: data.campaignId });
    }

    if (data.action === "UPSERT_SERVICE" && data.service) {
      await db
        .collection("influnex_services")
        .doc(data.service.id)
        .set(
          {
            ...data.service,
            tenantId: INFLUNEX_TENANT_ID,
            currency: "TRY",
            updatedBy: guard.actorUid,
            updatedAt: now,
          },
          { merge: true }
        );
      await syncCreatorStartingPrice(db, data.service.creatorId, now);
      invalidateLiveStoreCache();
      await audit("UPSERT_SERVICE", { serviceId: data.service.id });
      return NextResponse.json({ ok: true, serviceId: data.service.id });
    }

    if (data.action === "DELETE_SERVICE" && data.serviceId) {
      const serviceRef = db.collection("influnex_services").doc(data.serviceId);
      const serviceSnap = await serviceRef.get();
      const ownerCreatorId = serviceSnap.exists
        ? String(
            (serviceSnap.data() as { creatorId?: unknown } | undefined)
              ?.creatorId || ""
          )
        : "";
      await serviceRef.delete();
      if (ownerCreatorId) {
        await syncCreatorStartingPrice(db, ownerCreatorId, now);
      }
      invalidateLiveStoreCache();
      await audit("DELETE_SERVICE", { serviceId: data.serviceId });
      return NextResponse.json({ ok: true, deletedServiceId: data.serviceId });
    }

    if (data.action === "DELETE_USER" && data.userId) {
      const userId = data.userId;
      if (userId === guard.actorUid) {
        return conflict("Kendi yönetici hesabınızı silemezsiniz.");
      }

      const [targetUserSnap, targetAuthRecord] = await Promise.all([
        db.collection("influnex_users").doc(userId).get(),
        typeof services.auth?.getUser === "function"
          ? Promise.resolve(services.auth.getUser(userId)).catch(() => null)
          : Promise.resolve(null),
      ]);
      const targetUserData = targetUserSnap.exists
        ? (targetUserSnap.data() as { email?: unknown; role?: unknown } | undefined)
        : undefined;
      const targetEmail = String(
        targetAuthRecord?.email || targetUserData?.email || ""
      )
        .trim()
        .toLowerCase();
      if (targetUserData?.role === "ADMIN" || isSuperAdminEmail(targetEmail)) {
        return conflict("Süper yönetici veya yönetici hesabı silinemez.");
      }

      // Money in flight belongs to this account; settle or refund it first.
      const ordersCol = db.collection("influnex_orders");
      const [asAdvertiser, asCreator] = await Promise.all([
        ordersCol.where("advertiserId", "==", userId).get(),
        ordersCol.where("creatorId", "==", userId).get(),
      ]);
      const openOrder = [...asAdvertiser.docs, ...asCreator.docs].find((d) => {
        const st = orderStatusOf(d.data() as OrderDoc);
        return st === "PAYMENT_REVIEW" || FUNDS_HELD_ORDER_STATUSES.includes(st);
      });
      if (openOrder) {
        return conflict(
          "Bu üyenin ödemesi alınmış veya incelemede olan siparişi var. Önce hakediş veya iade tamamlanmalı."
        );
      }

      const ownedServices = await db
        .collection("influnex_services")
        .where("creatorId", "==", userId)
        .get();
      const ownedCampaigns = await db
        .collection("influnex_campaigns")
        .where("advertiserId", "==", userId)
        .get();
      const fundedCampaign = ownedCampaigns.docs.find((d) => {
        const c = (d.data() || {}) as {
          fundingModel?: unknown;
          fundingStatus?: unknown;
          remainingAmountMinorUnits?: unknown;
        };
        return (
          c.fundingModel === "PREPAID" &&
          (Number(c.remainingAmountMinorUnits ?? 0) > 0 ||
            c.fundingStatus === "FUNDED" ||
            c.fundingStatus === "PAYMENT_REVIEW" ||
            c.fundingStatus === "CLOSED_REFUND_PENDING")
        );
      });
      if (fundedCampaign) {
        return conflict(
          "Bu üyenin ön ödemeli bakiyesi veya ödeme/iade incelemesi süren kampanyası var. Önce bütçe kapatılmalıdır."
        );
      }

      for (const serviceDoc of ownedServices.docs) {
        await db.collection("influnex_services").doc(serviceDoc.id).delete();
      }
      const rejectedProposals = await rejectCreatorPendingProposals(
        db,
        userId,
        guard.actorUid,
        now
      );
      const cancelledCreatorOffers = await cancelOpenBrandOffers(
        db,
        "creatorId",
        userId,
        guard.actorUid,
        now
      );
      const cancelledAdvOffers = await cancelOpenBrandOffers(
        db,
        "advertiserId",
        userId,
        guard.actorUid,
        now
      );
      for (const campaignDoc of ownedCampaigns.docs) {
        if ((campaignDoc.data() as { status?: unknown }).status === "OPEN") {
          await db
            .collection("influnex_campaigns")
            .doc(campaignDoc.id)
            .set(
              { status: "CLOSED", updatedBy: guard.actorUid, updatedAt: now },
              { merge: true }
            );
        }
      }
      await db.collection("influnex_publicCreatorProfiles").doc(userId).delete();
      await db.collection("influnex_privateCreatorProfiles").doc(userId).delete();
      await db.collection("influnex_advertiserProfiles").doc(userId).delete();
      await db.collection("influnex_users").doc(userId).delete();

      // Without this the person could still sign in with a deleted membership.
      try {
        await services.auth.deleteUser(userId);
      } catch (error) {
        const code =
          typeof error === "object" && error !== null && "code" in error
            ? String((error as { code: unknown }).code)
            : "";
        if (code !== "auth/user-not-found") throw error;
      }

      invalidateLiveStoreCache();
      await audit("DELETE_USER", {
        userId,
        deletedServices: ownedServices.docs.length,
        rejectedProposals,
        cancelledOffers: cancelledCreatorOffers + cancelledAdvOffers,
      });
      return NextResponse.json({ ok: true, deletedUserId: userId });
    }

    if (
      data.action === "SET_CREATOR_COMMISSION" &&
      data.creatorId &&
      data.commissionBps !== undefined
    ) {
      const normalized =
        data.commissionBps === null
          ? null
          : normalizeCommissionBpsOverride(data.commissionBps);
      if (data.commissionBps !== null && normalized === null) {
        return NextResponse.json(
          { error: "Komisyon oranı 0 ile 1500 bps (%0–%15) arasında olmalıdır." },
          { status: 400 }
        );
      }
      const creatorSnap = await db
        .collection("influnex_publicCreatorProfiles")
        .doc(data.creatorId)
        .get();
      if (!creatorSnap.exists) {
        return NextResponse.json(
          { error: "Influencer profili bulunamadı." },
          { status: 404 }
        );
      }
      await db
        .collection("influnex_privateCreatorProfiles")
        .doc(data.creatorId)
        .set(
          {
            creatorId: data.creatorId,
            tenantId: INFLUNEX_TENANT_ID,
            commissionBpsOverride: normalized,
            updatedBy: guard.actorUid,
            updatedAt: now,
          },
          { merge: true }
        );
      await audit("SET_CREATOR_COMMISSION", {
        creatorId: data.creatorId,
        commissionBpsOverride: normalized,
      });
      return NextResponse.json({
        ok: true,
        creatorId: data.creatorId,
        commissionBpsOverride: normalized,
      });
    }

    if (
      data.action === "SET_CREATOR_CATEGORIES" &&
      data.creatorId &&
      data.categorySlugs?.length
    ) {
      const validSlugs = new Set(INITIAL_CATEGORIES.map((c) => c.slugTr));
      const cleanSlugs = Array.from(
        new Set(data.categorySlugs.filter((s) => validSlugs.has(s)))
      );
      if (cleanSlugs.length === 0) {
        return NextResponse.json(
          { error: "En az 1 geçerli kategori seçilmelidir." },
          { status: 400 }
        );
      }
      const creatorRef = db
        .collection("influnex_publicCreatorProfiles")
        .doc(data.creatorId);
      const creatorSnap = await creatorRef.get();
      if (!creatorSnap.exists) {
        return NextResponse.json(
          { error: "Influencer profili bulunamadı." },
          { status: 404 }
        );
      }
      await creatorRef.set(
        {
          categorySlugs: cleanSlugs,
          updatedBy: guard.actorUid,
          updatedAt: now,
        },
        { merge: true }
      );
      await db
        .collection("influnex_users")
        .doc(data.creatorId)
        .set(
          {
            primaryCategory: cleanSlugs[0],
            updatedAt: now,
          },
          { merge: true }
        )
        .catch(() => undefined);
      invalidateLiveStoreCache("influnex_publicCreatorProfiles");
      await audit("SET_CREATOR_CATEGORIES", {
        creatorId: data.creatorId,
        categorySlugs: cleanSlugs,
      });
      return NextResponse.json({
        ok: true,
        creatorId: data.creatorId,
        categorySlugs: cleanSlugs,
      });
    }

    if (
      data.action === "SET_CATEGORY_FLOOR_PRICE" &&
      data.categorySlug &&
      data.minPriceMinorUnits !== undefined
    ) {
      const cat = INITIAL_CATEGORIES.find(
        (c) => c.slugTr === data.categorySlug
      );
      if (!cat) {
        return NextResponse.json(
          { error: "Geçersiz kategori." },
          { status: 400 }
        );
      }
      if (
        data.minPriceMinorUnits > 0 &&
        data.minPriceMinorUnits < 10_000
      ) {
        return NextResponse.json(
          { error: "Taban fiyat 0 TL (serbest) veya en az 100 TL olmalıdır." },
          { status: 400 }
        );
      }
      const pricingRef = db
        .collection(CATEGORY_PRICING_COLLECTION)
        .doc(CATEGORY_PRICING_DOC_ID);
      const pricingSnap = await pricingRef.get();
      const currentPrices = pricingSnap.exists
        ? normalizeFloorPriceMap(pricingSnap.data()?.pricesMinorUnits)
        : {};
      const nextPrices = { ...currentPrices };
      if (data.minPriceMinorUnits === 0) {
        delete nextPrices[cat.slugTr];
      } else {
        nextPrices[cat.slugTr] = data.minPriceMinorUnits;
      }
      await pricingRef.set(
        {
          tenantId: INFLUNEX_TENANT_ID,
          pricesMinorUnits: nextPrices,
          updatedBy: guard.actorUid,
          updatedAt: now,
        },
        { merge: true }
      );
      invalidateCategoryPricingCache();
      await audit("SET_CATEGORY_FLOOR_PRICE", {
        categorySlug: cat.slugTr,
        minPriceMinorUnits: data.minPriceMinorUnits,
      });
      return NextResponse.json({
        ok: true,
        categorySlug: cat.slugTr,
        minPriceMinorUnits: data.minPriceMinorUnits,
        pricesMinorUnits: nextPrices,
      });
    }

    return NextResponse.json({ error: "INVALID_PAYLOAD" }, { status: 400 });
  } catch (error) {
    if (error instanceof OrderConflictError) {
      return conflict(error.message);
    }
    if (error instanceof OrderPersistenceError) {
      console.error("[ADMIN_WORKSPACE_ORDER_PERSIST_FAILED]", error.cause);
      return NextResponse.json({ error: error.message }, { status: 503 });
    }
    console.error("[ADMIN_WORKSPACE_POST_FAILED]", error);
    return NextResponse.json({ error: "INTERNAL_ERROR" }, { status: 500 });
  }
}
