import { NextResponse } from "next/server";
import { z } from "zod";
import { invalidateLiveStoreCache } from "@/lib/data/liveStore";
import { getInfluNexAdminServices } from "@/lib/firebase/admin";
import { INFLUNEX_TENANT_ID, withTenantIsolation } from "@/lib/firebase/isolation";
import { resolveOrderWithSync } from "@/lib/orders/repository";
import {
  recordApiMutationAudit,
  verifyApiMutationRequest,
  verifyApiTokenRequest,
} from "@/lib/security/apiGuard";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const CreateOrderReviewSchema = z.object({
  rating: z.number().int().min(1).max(5),
  comment: z
    .string()
    .trim()
    .min(5, "Yorum en az 5 karakter olmalıdır.")
    .max(500, "Yorum en fazla 500 karakter olabilir."),
});

const REVIEWABLE_STATUSES = new Set([
  "COMPLETED",
  "PAYOUT_PENDING",
  "PAYOUT_COMPLETED",
]);

export async function GET(
  req: Request,
  context: { params: Promise<{ id: string }> }
) {
  const guard = await verifyApiTokenRequest(req);
  if (!guard.allowed) {
    return NextResponse.json({ error: guard.error }, { status: guard.status });
  }

  const { id } = await context.params;
  const order = await resolveOrderWithSync(decodeURIComponent(id || "").trim());
  if (!order) {
    return NextResponse.json({ error: "ORDER_NOT_FOUND" }, { status: 404 });
  }

  if (
    guard.actorRole !== "ADMIN" &&
    guard.actorUid !== order.advertiserId &&
    guard.actorUid !== order.creatorId
  ) {
    return NextResponse.json(
      { error: "IDOR_FORBIDDEN_ORDER_ACCESS" },
      { status: 403 }
    );
  }

  try {
    const db = getInfluNexAdminServices().firestore;
    const snap = await db
      .collection("influnex_reviews")
      .doc(`rev_${order.id}`)
      .get();
    if (!snap.exists) {
      return NextResponse.json({ review: null });
    }
    const data = snap.data() as Record<string, unknown>;
    if (data.tenantId && data.tenantId !== INFLUNEX_TENANT_ID) {
      return NextResponse.json({ review: null });
    }
    return NextResponse.json({ review: { id: snap.id, ...data } });
  } catch (err) {
    console.error("[ORDER_REVIEW_GET_FAILED]", err);
    return NextResponse.json(
      { error: "Değerlendirme yüklenemedi." },
      { status: 503 }
    );
  }
}

export async function POST(
  req: Request,
  context: { params: Promise<{ id: string }> }
) {
  const guard = await verifyApiMutationRequest(req, {
    endpoint: "/api/v1/orders/[id]/review",
    action: "SUBMIT_ORDER_REVIEW",
    allowedRoles: ["ADVERTISER", "ADMIN"],
    maxRequestsPerMinute: 15,
  });
  if (!guard.allowed) {
    return NextResponse.json({ error: guard.error }, { status: guard.status });
  }

  const parsed = CreateOrderReviewSchema.safeParse(
    await req.json().catch(() => null)
  );
  if (!parsed.success) {
    return NextResponse.json(
      {
        error: parsed.error.issues[0]?.message || "Lütfen 1-5 arası puan ve yorum girin.",
        issues: parsed.error.issues,
      },
      { status: 400 }
    );
  }

  const { id } = await context.params;
  const order = await resolveOrderWithSync(decodeURIComponent(id || "").trim());
  if (!order) {
    return NextResponse.json({ error: "ORDER_NOT_FOUND" }, { status: 404 });
  }

  if (guard.actorRole !== "ADMIN" && guard.actorUid !== order.advertiserId) {
    return NextResponse.json(
      { error: "Yalnızca siparişi veren marka değerlendirme bırakabilir." },
      { status: 403 }
    );
  }

  if (!REVIEWABLE_STATUSES.has(order.status)) {
    return NextResponse.json(
      {
        error:
          "Değerlendirme yalnızca teslimi onaylanmış (tamamlanan) siparişler için bırakılabilir.",
      },
      { status: 409 }
    );
  }

  const reviewId = `rev_${order.id}`;
  const now = new Date().toISOString();

  try {
    const db = getInfluNexAdminServices().firestore;
    const revRef = db.collection("influnex_reviews").doc(reviewId);
    const existing = await revRef.get();
    if (existing.exists) {
      return NextResponse.json(
        { error: "Bu sipariş için değerlendirme zaten kaydedildi." },
        { status: 409 }
      );
    }

    const reviewDoc = withTenantIsolation({
      id: reviewId,
      orderId: order.id,
      orderCode: order.orderCode,
      creatorId: order.creatorId,
      creatorUsername: order.creatorUsername,
      advertiserId: order.advertiserId,
      brandName: order.advertiserBrandName || "Marka",
      rating: parsed.data.rating,
      comment: parsed.data.comment,
      isPublished: true,
      createdAt: now,
    });

    await revRef.set(reviewDoc);

    // Recompute real verified review stats for this creator profile
    const [creatorReviewsSnap, creatorOrdersSnap] = await Promise.all([
      db
        .collection("influnex_reviews")
        .where("creatorId", "==", order.creatorId)
        .get(),
      db
        .collection("influnex_orders")
        .where("creatorId", "==", order.creatorId)
        .get(),
    ]);

    const publishedRatings = creatorReviewsSnap.docs
      .map((d) => d.data() as Record<string, unknown>)
      .filter(
        (d) =>
          d.isPublished === true &&
          (!d.tenantId || d.tenantId === INFLUNEX_TENANT_ID) &&
          typeof d.rating === "number"
      )
      .map((d) => Number(d.rating));

    const verifiedReviewCount = publishedRatings.length;
    const averageRating =
      verifiedReviewCount > 0
        ? Math.round(
            (publishedRatings.reduce((s, r) => s + r, 0) / verifiedReviewCount) *
              100
          ) / 100
        : null;
    const completedOrdersCount = creatorOrdersSnap.docs.filter((d) => {
      const st = String(d.data()?.status || "");
      return REVIEWABLE_STATUSES.has(st);
    }).length;

    await db
      .collection("influnex_publicCreatorProfiles")
      .doc(order.creatorId)
      .set(
        {
          verifiedReviewCount,
          averageRating,
          completedOrdersCount,
          updatedAt: now,
        },
        { merge: true }
      )
      .catch(() => null);

    invalidateLiveStoreCache();

    await recordApiMutationAudit({
      endpoint: "/api/v1/orders/[id]/review",
      actorUid: guard.actorUid,
      actorRole: guard.actorRole,
      action: "SUBMIT_ORDER_REVIEW",
      metadata: {
        orderId: order.id,
        orderCode: order.orderCode,
        creatorId: order.creatorId,
        rating: parsed.data.rating,
      },
    });

    return NextResponse.json(
      {
        ok: true,
        review: reviewDoc,
        verifiedReviewCount,
        averageRating,
      },
      { status: 201 }
    );
  } catch (err) {
    console.error("[ORDER_REVIEW_POST_FAILED]", err);
    return NextResponse.json(
      { error: "Değerlendirme kaydedilirken sunucu hatası oluştu." },
      { status: 503 }
    );
  }
}
