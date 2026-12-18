import { NextResponse } from "next/server";
import { z } from "zod";
import { invalidateLiveStoreCache } from "@/lib/data/liveStore";
import {
  resolveNotificationEmail,
  sendBrandOfferAcceptedToAdvertiserEmail,
  sendBrandOfferApprovedToCreatorEmail,
  sendBrandOfferRejectedToAdvertiserEmail,
} from "@/lib/email/brandOfferEmail";
import { resolveCreatorCommissionBps } from "@/lib/finance/creatorCommission";
import { getInfluNexAdminServices } from "@/lib/firebase/admin";
import { INFLUNEX_TENANT_ID } from "@/lib/firebase/isolation";
import {
  allocateNextOrderCode,
  globalOrderEngine,
  OrderConflictError,
  OrderPersistenceError,
  persistOrderAndEffects,
} from "@/lib/orders/repository";
import { OrderStateMachineEngine } from "@/lib/orders/stateMachine";
import {
  recordApiMutationAudit,
  verifyApiMutationRequest,
} from "@/lib/security/apiGuard";
import type { BrandOfferRecord } from "@/lib/types/domain";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const BrandOfferActionSchema = z.object({
  action: z.enum([
    "ADMIN_APPROVE",
    "ADMIN_REJECT",
    "CREATOR_ACCEPT",
    "CREATOR_REJECT",
    "ADVERTISER_CANCEL",
  ]),
  agreedPriceMinorUnits: z
    .number()
    .int()
    .min(10_000, "Onaylanan tutar en az 100 TL olmalıdır.")
    .max(500_000_000)
    .optional(),
  note: z.string().trim().max(1000).optional(),
});

export async function POST(
  req: Request,
  context: { params: Promise<{ id: string }> }
) {
  const { id: offerId } = await context.params;
  const guard = await verifyApiMutationRequest(req, {
    endpoint: "/api/v1/brand-offers/[id]/action",
    action: "BRAND_OFFER_ACTION",
    allowedRoles: ["ADMIN", "CREATOR", "ADVERTISER"],
    maxRequestsPerMinute: 25,
  });
  if (!guard.allowed) {
    return NextResponse.json({ error: guard.error }, { status: guard.status });
  }

  const rawBody = await req.json().catch(() => null);
  const parsed = BrandOfferActionSchema.safeParse(rawBody);
  if (!parsed.success) {
    return NextResponse.json(
      {
        error:
          parsed.error.issues[0]?.message ||
          "Geçersiz teklif işlemi.",
        issues: parsed.error.issues,
      },
      { status: 400 }
    );
  }

  try {
    const adminServices = getInfluNexAdminServices();
    const db = adminServices.firestore;
    const offerRef = db.collection("influnex_brandOffers").doc(offerId);
    const snap = await offerRef.get();
    if (!snap.exists) {
      return NextResponse.json(
        { error: "Teklif bulunamadı." },
        { status: 404 }
      );
    }
    const offer = {
      id: snap.id,
      ...(snap.data() as Omit<BrandOfferRecord, "id">),
    };
    if (offer.tenantId && offer.tenantId !== INFLUNEX_TENANT_ID) {
      return NextResponse.json(
        { error: "Teklif bulunamadı." },
        { status: 404 }
      );
    }

    const now = new Date().toISOString();
    const { action, agreedPriceMinorUnits, note } = parsed.data;

    if (action === "ADMIN_APPROVE" || action === "ADMIN_REJECT") {
      if (guard.actorRole !== "ADMIN") {
        return NextResponse.json(
          { error: "Bu işlem için yönetici yetkisi gereklidir." },
          { status: 403 }
        );
      }
      if (offer.status !== "PENDING_ADMIN_REVIEW") {
        return NextResponse.json(
          { error: "Bu teklif yönetici değerlendirme aşamasında değil." },
          { status: 409 }
        );
      }

      const patch: Record<string, unknown> =
        action === "ADMIN_APPROVE"
          ? {
              status: "PENDING_CREATOR_APPROVAL",
              agreedPriceMinorUnits:
                agreedPriceMinorUnits ?? offer.proposedPriceMinorUnits,
              ...(note ? { adminNote: note } : {}),
              adminReviewedBy: guard.actorUid,
              adminReviewedAt: now,
              updatedAt: now,
            }
          : {
              status: "REJECTED_BY_ADMIN",
              ...(note ? { adminNote: note } : {}),
              adminReviewedBy: guard.actorUid,
              adminReviewedAt: now,
              updatedAt: now,
            };

      await offerRef.set(patch, { merge: true });

      if (action === "ADMIN_APPROVE") {
        try {
          const creatorEmail = await resolveNotificationEmail(
            adminServices,
            offer.creatorId,
            "influnex_privateCreatorProfiles"
          );
          if (creatorEmail) {
            const commissionBps = await resolveCreatorCommissionBps(
              db,
              offer.creatorId
            );
            await sendBrandOfferApprovedToCreatorEmail({
              toEmail: creatorEmail,
              offerCode: offer.offerCode,
              creatorDisplayName: offer.creatorDisplayName,
              advertiserBrandName: offer.advertiserBrandName,
              categoryNameTr: offer.categoryNameTr,
              agreedPriceMinorUnits:
                agreedPriceMinorUnits ?? offer.proposedPriceMinorUnits,
              commissionBps,
              deliveryDays: offer.deliveryDays,
              brief: offer.brief,
              adminNote: note,
            });
          }
        } catch (mailErr) {
          console.error("[BRAND_OFFER_CREATOR_MAIL_FAILED]", mailErr);
        }
      } else {
        try {
          const advEmail = await resolveNotificationEmail(
            adminServices,
            offer.advertiserId,
            "influnex_advertiserProfiles"
          );
          if (advEmail) {
            await sendBrandOfferRejectedToAdvertiserEmail({
              toEmail: advEmail,
              offerCode: offer.offerCode,
              advertiserBrandName: offer.advertiserBrandName,
              creatorDisplayName: offer.creatorDisplayName,
              rejectedBy: "ADMIN",
              note,
            });
          }
        } catch (mailErr) {
          console.error("[BRAND_OFFER_REJECT_MAIL_FAILED]", mailErr);
        }
      }

      await recordApiMutationAudit({
        endpoint: "/api/v1/brand-offers/[id]/action",
        actorUid: guard.actorUid,
        actorRole: guard.actorRole,
        action,
        metadata: {
          offerId: offer.id,
          offerCode: offer.offerCode,
          agreedPriceMinorUnits: patch.agreedPriceMinorUnits,
        },
      });
      return NextResponse.json({ ...offer, ...patch });
    }

    if (action === "CREATOR_ACCEPT") {
      if (
        guard.actorRole !== "CREATOR" &&
        guard.actorRole !== "ADMIN"
      ) {
        return NextResponse.json({ error: "FORBIDDEN" }, { status: 403 });
      }
      if (guard.actorRole === "CREATOR" && offer.creatorId !== guard.actorUid) {
        return NextResponse.json(
          { error: "IDOR_FORBIDDEN_OFFER" },
          { status: 403 }
        );
      }
      if (offer.status !== "PENDING_CREATOR_APPROVAL") {
        return NextResponse.json(
          { error: "Bu teklif yayıncı onayına açık değil." },
          { status: 409 }
        );
      }

      const finalAmountMinorUnits =
        offer.agreedPriceMinorUnits || offer.proposedPriceMinorUnits;
      const commissionBps = await resolveCreatorCommissionBps(
        db,
        offer.creatorId
      );
      const orderCode = await allocateNextOrderCode();
      const orderId = `ord_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
      const engine = new OrderStateMachineEngine();
      const order = engine.createOrder({
        id: orderId,
        orderCode,
        sourceType: "BRAND_OFFER",
        fundingSource: "DIRECT_ORDER_TRANSFER",
        initialStatus: "PAYMENT_PENDING",
        brandOfferId: offer.id,
        commissionBps,
        advertiserId: offer.advertiserId,
        advertiserBrandName: offer.advertiserBrandName,
        creatorId: offer.creatorId,
        creatorUsername: offer.creatorUsername,
        serviceId: offer.serviceId || `ofr_srv_${offer.id}`,
        serviceTitle: offer.serviceTitle,
        platform: offer.platform,
        grossAmountMinorUnits: finalAmountMinorUnits,
        deliveryDays: offer.deliveryDays,
        maxRevisions: 2,
        usageRights: "30 gün organik marka kanalı paylaşımı",
        paidAdsReuseAllowed: offer.platform === "UGC",
        acceptedTermsVersion: "2026-12-brand-offer-v1",
      });

      const offerPatch = {
        status: "ACCEPTED_AWAITING_PAYMENT" as const,
        orderId: order.id,
        orderCode: order.orderCode,
        ...(note ? { creatorNote: note } : {}),
        creatorRespondedAt: now,
        updatedAt: now,
      };

      await persistOrderAndEffects({
        order,
        events: engine.getOrderEvents(order.id),
        expectedPreviousStatus: null,
        preconditions: [
          {
            ref: offerRef,
            assert: (s) => {
              const st = s.exists
                ? (s.data() as { status?: unknown } | undefined)?.status
                : undefined;
              if (st !== "PENDING_CREATOR_APPROVAL") {
                throw new OrderConflictError(
                  "OFFER_ALREADY_PROCESSED: Bu teklif zaten yanıtlanmış."
                );
              }
            },
            patch: offerPatch,
          },
        ],
      });
      globalOrderEngine.hydrateOrder(order, true);
      invalidateLiveStoreCache("influnex_orders");

      try {
        const advEmail = await resolveNotificationEmail(
          adminServices,
          offer.advertiserId,
          "influnex_advertiserProfiles"
        );
        if (advEmail) {
          await sendBrandOfferAcceptedToAdvertiserEmail({
            toEmail: advEmail,
            offerCode: offer.offerCode,
            orderCode: order.orderCode,
            advertiserBrandName: offer.advertiserBrandName,
            creatorDisplayName: offer.creatorDisplayName,
            creatorUsername: offer.creatorUsername,
            agreedPriceMinorUnits: finalAmountMinorUnits,
            deliveryDays: offer.deliveryDays,
          });
        }
      } catch (mailErr) {
        console.error("[BRAND_OFFER_ACCEPT_MAIL_FAILED]", mailErr);
      }

      await recordApiMutationAudit({
        endpoint: "/api/v1/brand-offers/[id]/action",
        actorUid: guard.actorUid,
        actorRole: guard.actorRole,
        action: "CREATOR_ACCEPT_BRAND_OFFER",
        metadata: {
          offerId: offer.id,
          offerCode: offer.offerCode,
          orderId: order.id,
          orderCode: order.orderCode,
          grossAmountMinorUnits: finalAmountMinorUnits,
          commissionBps,
        },
      });

      return NextResponse.json({
        offer: { ...offer, ...offerPatch },
        order,
      });
    }

    if (action === "CREATOR_REJECT") {
      if (guard.actorRole === "CREATOR" && offer.creatorId !== guard.actorUid) {
        return NextResponse.json(
          { error: "IDOR_FORBIDDEN_OFFER" },
          { status: 403 }
        );
      }
      if (guard.actorRole === "ADVERTISER") {
        return NextResponse.json({ error: "FORBIDDEN" }, { status: 403 });
      }
      if (offer.status !== "PENDING_CREATOR_APPROVAL") {
        return NextResponse.json(
          { error: "Bu teklif yayıncı onayına açık değil." },
          { status: 409 }
        );
      }
      const patch = {
        status: "REJECTED_BY_CREATOR" as const,
        ...(note ? { creatorNote: note } : {}),
        creatorRespondedAt: now,
        updatedAt: now,
      };
      await offerRef.set(patch, { merge: true });

      try {
        const advEmail = await resolveNotificationEmail(
          adminServices,
          offer.advertiserId,
          "influnex_advertiserProfiles"
        );
        if (advEmail) {
          await sendBrandOfferRejectedToAdvertiserEmail({
            toEmail: advEmail,
            offerCode: offer.offerCode,
            advertiserBrandName: offer.advertiserBrandName,
            creatorDisplayName: offer.creatorDisplayName,
            rejectedBy: "CREATOR",
            note,
          });
        }
      } catch (mailErr) {
        console.error("[BRAND_OFFER_CREATOR_REJECT_MAIL_FAILED]", mailErr);
      }

      await recordApiMutationAudit({
        endpoint: "/api/v1/brand-offers/[id]/action",
        actorUid: guard.actorUid,
        actorRole: guard.actorRole,
        action: "CREATOR_REJECT_BRAND_OFFER",
        metadata: { offerId: offer.id, offerCode: offer.offerCode },
      });
      return NextResponse.json({ ...offer, ...patch });
    }

    if (action === "ADVERTISER_CANCEL") {
      if (
        guard.actorRole !== "ADMIN" &&
        offer.advertiserId !== guard.actorUid
      ) {
        return NextResponse.json(
          { error: "IDOR_FORBIDDEN_OFFER" },
          { status: 403 }
        );
      }
      if (
        offer.status !== "PENDING_ADMIN_REVIEW" &&
        offer.status !== "PENDING_CREATOR_APPROVAL"
      ) {
        return NextResponse.json(
          { error: "Bu teklif artık iptal edilemez." },
          { status: 409 }
        );
      }
      const patch = {
        status: "CANCELLED" as const,
        updatedAt: now,
      };
      await offerRef.set(patch, { merge: true });
      await recordApiMutationAudit({
        endpoint: "/api/v1/brand-offers/[id]/action",
        actorUid: guard.actorUid,
        actorRole: guard.actorRole,
        action: "ADVERTISER_CANCEL_BRAND_OFFER",
        metadata: { offerId: offer.id, offerCode: offer.offerCode },
      });
      return NextResponse.json({ ...offer, ...patch });
    }

    return NextResponse.json({ error: "INVALID_ACTION" }, { status: 400 });
  } catch (err) {
    if (err instanceof OrderConflictError) {
      return NextResponse.json({ error: err.message }, { status: 409 });
    }
    if (err instanceof OrderPersistenceError) {
      console.error("[BRAND_OFFER_ORDER_PERSIST_FAILED]", err.cause);
      return NextResponse.json({ error: err.message }, { status: 503 });
    }
    console.error("[BRAND_OFFER_ACTION_FAILED]", err);
    return NextResponse.json(
      { error: "Teklif işlemi tamamlanamadı." },
      { status: 500 }
    );
  }
}
