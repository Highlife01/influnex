import { NextResponse } from "next/server";
import { z } from "zod";
import {
  normalizePhoneNumber,
  PHONE_VALIDATION_ERROR_TR,
} from "@/lib/contact/phone";
import { invalidateLiveStoreCache } from "@/lib/data/liveStore";
import { getInfluNexAdminServices } from "@/lib/firebase/admin";
import {
  enforcePublicProfileDataIsolation,
  INFLUNEX_TENANT_ID,
} from "@/lib/firebase/isolation";
import { normalizeCreatorSocialLinks } from "@/lib/social/creatorSocialLinks";
import {
  appendApiMutationAuditLog,
  verifyApiMutationRequest,
  verifyApiTokenRequest,
} from "@/lib/security/apiGuard";

export const runtime = "nodejs";

const OrderInputSchema = z.object({
  orderCode: z.string().min(4).max(60),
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
  totalFollowers: z.number().int().min(100),
  averageEngagementRate: z.number().min(0.1).max(100),
  startingPriceMinorUnits: z.number().int().min(10_000),
  headlineTr: z.string().trim().min(5).max(180),
  headlineEn: z.string().trim().min(5).max(180).optional(),
  bioTr: z.string().trim().min(10).max(1500),
  bioEn: z.string().trim().min(10).max(1500).optional(),
  avatarUrl: z.string().min(5).max(500),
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
  budgetMinorUnits: z.number().int().min(50_000),
  deliveryDeadline: z.string().min(4).max(80),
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
  priceMinorUnits: z.number().int().min(10_000),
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
  privateEmail: z.string().email().max(160).or(z.literal("")).optional(),
  privatePhone: z.string().trim().max(32).or(z.literal("")).optional(),
  campaign: CampaignInputSchema.optional(),
  campaignId: z.string().min(3).max(128).optional(),
  service: ServiceInputSchema.optional(),
  serviceId: z.string().min(3).max(128).optional(),
  userId: z.string().min(3).max(128).optional(),
});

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
    ] = await Promise.all([
      db.collection("influnex_orders").get(),
      db.collection("influnex_campaigns").get(),
      db.collection("influnex_publicCreatorProfiles").get(),
      db.collection("influnex_privateCreatorProfiles").get(),
      db.collection("influnex_advertiserProfiles").get(),
      db.collection("influnex_services").get(),
      db.collection("influnex_users").get(),
    ]);

    const privateEmails: Record<string, string> = {};
    const privatePhones: Record<string, string> = {};
    for (const d of privateCreatorsSnap.docs) {
      const emailVal = d.data()?.privateEmail;
      if (typeof emailVal === "string" && emailVal.trim()) {
        privateEmails[d.id] = emailVal.trim();
      }
      const phoneVal = d.data()?.phone;
      if (typeof phoneVal === "string" && phoneVal.trim()) {
        privatePhones[d.id] = phoneVal.trim();
      }
    }

    const advertiserPhones: Record<string, string> = {};
    for (const d of advertiserProfilesSnap.docs) {
      const phoneVal = d.data()?.phone;
      if (typeof phoneVal === "string" && phoneVal.trim()) {
        advertiserPhones[d.id] = phoneVal.trim();
      }
    }

    const users = usersSnap.docs
      .map((d) => {
        const raw = d.data() as Record<string, unknown>;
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
      orders: ordersSnap.docs.map((d) => ({ id: d.id, ...d.data() })),
      campaigns: campaignsSnap.docs.map((d) => ({ id: d.id, ...d.data() })),
      creators: creatorsSnap.docs.map((d) => ({ id: d.id, ...d.data() })),
      privateEmails,
      privatePhones,
      advertiserPhones,
      services: servicesSnap.docs.map((d) => ({ id: d.id, ...d.data() })),
      users,
    });
  } catch (error) {
    console.error("[ADMIN_WORKSPACE_GET_FAILED]", error);
    return NextResponse.json({ error: "INTERNAL_ERROR" }, { status: 500 });
  }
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

  try {
    const db = getInfluNexAdminServices().firestore;
    const now = new Date().toISOString();
    const data = parsed.data;

    if (data.action === "UPSERT_ORDER" && data.order) {
      const ordersCol = db.collection("influnex_orders");
      let targetDocId = data.order.orderCode;
      if (typeof ordersCol.where === "function") {
        try {
          const existingSnap = await ordersCol
            .where("orderCode", "==", data.order.orderCode)
            .get();
          if (!existingSnap.empty && existingSnap.docs[0]?.id) {
            targetDocId = existingSnap.docs[0].id;
          }
        } catch {
          // fallback to orderCode doc key
        }
      }
      await ordersCol
        .doc(targetDocId)
        .set(
          {
            ...data.order,
            status: data.order.state,
            tenantId: INFLUNEX_TENANT_ID,
            updatedBy: guard.actorUid,
            updatedAt: now,
          },
          { merge: true }
        );
      invalidateLiveStoreCache();
      appendApiMutationAuditLog({
        endpoint: "/api/v1/admin/workspace",
        actorUid: guard.actorUid,
        actorRole: guard.actorRole,
        action: "UPSERT_ORDER",
        metadata: {
          orderCode: data.order.orderCode,
          state: data.order.state,
          grossTl: data.order.grossTl,
        },
      });
      return NextResponse.json({ ok: true, orderCode: data.order.orderCode });
    }

    if (data.action === "DELETE_ORDER" && data.orderCode) {
      await db.collection("influnex_orders").doc(data.orderCode).delete();
      appendApiMutationAuditLog({
        endpoint: "/api/v1/admin/workspace",
        actorUid: guard.actorUid,
        actorRole: guard.actorRole,
        action: "DELETE_ORDER",
        metadata: { orderCode: data.orderCode },
      });
      return NextResponse.json({ ok: true, deletedOrderCode: data.orderCode });
    }

    if (data.action === "UPSERT_CREATOR" && data.creator) {
      enforcePublicProfileDataIsolation(
        data.creator as unknown as Record<string, unknown>
      );
      const normalizedSocialLinks = normalizeCreatorSocialLinks(
        data.creator.socialLinks,
        data.creator.socialProfileUrl,
        data.creator.primaryPlatform
      );
      await db
        .collection("influnex_publicCreatorProfiles")
        .doc(data.creator.id)
        .set(
          {
            ...data.creator,
            ...(normalizedSocialLinks ? { socialLinks: normalizedSocialLinks } : {}),
            tenantId: INFLUNEX_TENANT_ID,
            countryCode: "TR",
            spokenLanguages: ["tr"],
            metricVerificationSource: "ADMIN_VERIFIED",
            currency: "TRY",
            verifiedReviewCount: 0,
            averageRating: null,
            portfolio: [],
            verificationBadges: {
              emailVerified: false,
              phoneVerified: false,
              identityVerified: false,
              socialVerified: Boolean(
                data.creator.socialProfileUrl || normalizedSocialLinks
              ),
            },
            updatedBy: guard.actorUid,
            updatedAt: now,
          },
          { merge: true }
        );
      invalidateLiveStoreCache();
      appendApiMutationAuditLog({
        endpoint: "/api/v1/admin/workspace",
        actorUid: guard.actorUid,
        actorRole: guard.actorRole,
        action: "UPSERT_CREATOR",
        metadata: { creatorId: data.creator.id, username: data.creator.username },
      });
      return NextResponse.json({ ok: true, creatorId: data.creator.id });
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
      appendApiMutationAuditLog({
        endpoint: "/api/v1/admin/workspace",
        actorUid: guard.actorUid,
        actorRole: guard.actorRole,
        action: "UPSERT_CREATOR_EMAIL",
        metadata: { creatorId: data.creatorId },
      });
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
      appendApiMutationAuditLog({
        endpoint: "/api/v1/admin/workspace",
        actorUid: guard.actorUid,
        actorRole: guard.actorRole,
        action: "UPSERT_CREATOR_PHONE",
        metadata: { creatorId: data.creatorId, hasPhone: Boolean(normalizedPhone) },
      });
      return NextResponse.json({ ok: true, creatorId: data.creatorId });
    }

    if (data.action === "DELETE_CREATOR" && data.creatorId) {
      await db
        .collection("influnex_publicCreatorProfiles")
        .doc(data.creatorId)
        .delete();
      invalidateLiveStoreCache();
      appendApiMutationAuditLog({
        endpoint: "/api/v1/admin/workspace",
        actorUid: guard.actorUid,
        actorRole: guard.actorRole,
        action: "DELETE_CREATOR",
        metadata: { creatorId: data.creatorId },
      });
      return NextResponse.json({ ok: true, deletedCreatorId: data.creatorId });
    }

    if (data.action === "UPSERT_CAMPAIGN" && data.campaign) {
      await db
        .collection("influnex_campaigns")
        .doc(data.campaign.id)
        .set(
          {
            ...data.campaign,
            tenantId: INFLUNEX_TENANT_ID,
            advertiserId: guard.actorUid,
            currency: "TRY",
            targetCountryCode: "TR",
            updatedBy: guard.actorUid,
            updatedAt: now,
          },
          { merge: true }
        );
      invalidateLiveStoreCache();
      appendApiMutationAuditLog({
        endpoint: "/api/v1/admin/workspace",
        actorUid: guard.actorUid,
        actorRole: guard.actorRole,
        action: "UPSERT_CAMPAIGN",
        metadata: { campaignId: data.campaign.id, status: data.campaign.status },
      });
      return NextResponse.json({ ok: true, campaignId: data.campaign.id });
    }

    if (data.action === "DELETE_CAMPAIGN" && data.campaignId) {
      await db.collection("influnex_campaigns").doc(data.campaignId).delete();
      appendApiMutationAuditLog({
        endpoint: "/api/v1/admin/workspace",
        actorUid: guard.actorUid,
        actorRole: guard.actorRole,
        action: "DELETE_CAMPAIGN",
        metadata: { campaignId: data.campaignId },
      });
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
      invalidateLiveStoreCache();
      appendApiMutationAuditLog({
        endpoint: "/api/v1/admin/workspace",
        actorUid: guard.actorUid,
        actorRole: guard.actorRole,
        action: "UPSERT_SERVICE",
        metadata: { serviceId: data.service.id },
      });
      return NextResponse.json({ ok: true, serviceId: data.service.id });
    }

    if (data.action === "DELETE_SERVICE" && data.serviceId) {
      await db.collection("influnex_services").doc(data.serviceId).delete();
      appendApiMutationAuditLog({
        endpoint: "/api/v1/admin/workspace",
        actorUid: guard.actorUid,
        actorRole: guard.actorRole,
        action: "DELETE_SERVICE",
        metadata: { serviceId: data.serviceId },
      });
      return NextResponse.json({ ok: true, deletedServiceId: data.serviceId });
    }

    if (data.action === "DELETE_USER" && data.userId) {
      await db.collection("influnex_users").doc(data.userId).delete();
      appendApiMutationAuditLog({
        endpoint: "/api/v1/admin/workspace",
        actorUid: guard.actorUid,
        actorRole: guard.actorRole,
        action: "DELETE_USER",
        metadata: { userId: data.userId },
      });
      return NextResponse.json({ ok: true, deletedUserId: data.userId });
    }

    return NextResponse.json({ error: "INVALID_PAYLOAD" }, { status: 400 });
  } catch (error) {
    console.error("[ADMIN_WORKSPACE_POST_FAILED]", error);
    return NextResponse.json({ error: "INTERNAL_ERROR" }, { status: 500 });
  }
}
