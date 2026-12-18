import { NextResponse } from "next/server";
import { z } from "zod";
import { INITIAL_CATEGORIES } from "@/lib/data/catalog";
import { sendBrandOfferAdminEmail } from "@/lib/email/brandOfferEmail";
import { getCategoryFloorPrices } from "@/lib/finance/categoryPricing";
import { getInfluNexAdminServices } from "@/lib/firebase/admin";
import { INFLUNEX_TENANT_ID } from "@/lib/firebase/isolation";
import {
  recordApiMutationAudit,
  verifyApiMutationRequest,
  verifyApiTokenRequest,
} from "@/lib/security/apiGuard";
import type { BrandOfferRecord } from "@/lib/types/domain";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const CreateBrandOfferSchema = z.object({
  creatorId: z.string().min(3).max(128),
  categorySlug: z.string().regex(/^[a-z0-9-]+$/).min(2).max(80),
  serviceId: z.string().min(3).max(128).optional(),
  serviceTitle: z.string().trim().min(2).max(160).optional(),
  platform: z.enum(["INSTAGRAM", "TIKTOK", "YOUTUBE", "UGC"]).default("INSTAGRAM"),
  proposedPriceMinorUnits: z
    .number()
    .int()
    .min(10_000, "Teklif tutarı en az 100 TL olmalıdır.")
    .max(500_000_000, "Teklif tutarı en fazla 5.000.000 TL olabilir."),
  deliveryDays: z.number().int().min(1).max(60).default(5),
  sourceChannel: z.enum(["MARKETPLACE", "CREATOR_INVITE"]).optional(),
  brief: z
    .string()
    .trim()
    .min(10, "Lütfen en az 10 karakterlik kısa bir iş birliği özeti yazın.")
    .max(2000),
  advertiserBrandName: z.string().trim().min(2).max(120).optional(),
});

function buildOfferCode(): string {
  const year = new Date().getFullYear();
  const suffix = Math.random().toString(36).slice(2, 8).toUpperCase();
  return `TEK-${year}-${suffix}`;
}

export async function GET(req: Request) {
  const guard = await verifyApiTokenRequest(req, {
    allowedRoles: ["ADVERTISER", "CREATOR", "ADMIN"],
  });
  if (!guard.allowed) {
    return NextResponse.json({ error: guard.error }, { status: guard.status });
  }

  try {
    const db = getInfluNexAdminServices().firestore;
    const col = db.collection("influnex_brandOffers");
    const snap =
      guard.actorRole === "ADMIN"
        ? await col.get()
        : guard.actorRole === "ADVERTISER"
          ? await col.where("advertiserId", "==", guard.actorUid).get()
          : await col.where("creatorId", "==", guard.actorUid).get();

    const items = snap.docs
      .map((d) => ({
        id: d.id,
        ...(d.data() as Record<string, unknown>),
      }))
      .filter((o) => {
        const rec = o as { tenantId?: string; status?: string };
        if (rec.tenantId && rec.tenantId !== INFLUNEX_TENANT_ID) return false;
        // Creators only see offers AFTER admin approves them.
        if (
          guard.actorRole === "CREATOR" &&
          (rec.status === "PENDING_ADMIN_REVIEW" ||
            rec.status === "REJECTED_BY_ADMIN")
        ) {
          return false;
        }
        return true;
      })
      .sort((a, b) =>
        String((b as { createdAt?: string }).createdAt || "").localeCompare(
          String((a as { createdAt?: string }).createdAt || "")
        )
      );

    return NextResponse.json(
      { tenantId: INFLUNEX_TENANT_ID, total: items.length, items },
      { headers: { "Cache-Control": "no-store" } }
    );
  } catch (err) {
    console.error("[BRAND_OFFERS_GET_FAILED]", err);
    return NextResponse.json(
      { error: "Teklifler yüklenemedi." },
      { status: 500 }
    );
  }
}

export async function POST(req: Request) {
  const guard = await verifyApiMutationRequest(req, {
    endpoint: "/api/v1/brand-offers",
    action: "CREATE_BRAND_OFFER",
    allowedRoles: ["ADVERTISER", "ADMIN"],
    maxRequestsPerMinute: 15,
  });
  if (!guard.allowed) {
    return NextResponse.json({ error: guard.error }, { status: guard.status });
  }

  const rawBody = await req.json().catch(() => null);
  const parsed = CreateBrandOfferSchema.safeParse(rawBody);
  if (!parsed.success) {
    return NextResponse.json(
      {
        error:
          parsed.error.issues[0]?.message ||
          "Lütfen teklif bilgilerini kontrol edin.",
        issues: parsed.error.issues,
      },
      { status: 400 }
    );
  }

  if (parsed.data.creatorId === guard.actorUid) {
    return NextResponse.json(
      { error: "Kendi profilinize teklif gönderemezsiniz." },
      { status: 409 }
    );
  }

  const catObj = INITIAL_CATEGORIES.find(
    (c) => c.slugTr === parsed.data.categorySlug
  );
  if (!catObj) {
    return NextResponse.json(
      { error: "Geçersiz kategori seçimi." },
      { status: 400 }
    );
  }

  try {
    const db = getInfluNexAdminServices().firestore;
    const creatorSnap = await db
      .collection("influnex_publicCreatorProfiles")
      .doc(parsed.data.creatorId)
      .get();
    if (!creatorSnap.exists) {
      return NextResponse.json(
        { error: "İçerik üreticisi bulunamadı." },
        { status: 404 }
      );
    }
    const creator = (creatorSnap.data() || {}) as Record<string, unknown>;
    if (creator.status !== "APPROVED") {
      return NextResponse.json(
        { error: "Bu içerik üreticisi şu anda teklife açık değil." },
        { status: 409 }
      );
    }

    const floorMap = await getCategoryFloorPrices(db, { bypassCache: true });
    const categoryFloorMinorUnits = floorMap[catObj.slugTr] || 0;

    let brandName = parsed.data.advertiserBrandName || "";
    if (!brandName) {
      const advSnap = await db
        .collection("influnex_advertiserProfiles")
        .doc(guard.actorUid)
        .get()
        .catch(() => null);
      const advData = advSnap?.exists
        ? (advSnap.data() as Record<string, unknown>)
        : undefined;
      brandName =
        (typeof advData?.brandName === "string" && advData.brandName.trim()) ||
        (typeof advData?.companyName === "string" && advData.companyName.trim()) ||
        "Marka";
    }

    const now = new Date().toISOString();
    const offer: BrandOfferRecord = {
      id: `ofr_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
      tenantId: INFLUNEX_TENANT_ID,
      offerCode: buildOfferCode(),
      advertiserId: guard.actorUid,
      advertiserBrandName: brandName.slice(0, 120),
      creatorId: parsed.data.creatorId,
      creatorUsername: String(creator.username || ""),
      creatorDisplayName: String(creator.displayName || creator.username || "İçerik Üreticisi"),
      categorySlug: catObj.slugTr,
      categoryNameTr: catObj.nameTr,
      categoryFloorMinorUnits,
      ...(parsed.data.serviceId ? { serviceId: parsed.data.serviceId } : {}),
      serviceTitle:
        parsed.data.serviceTitle ||
        `${catObj.nameTr} Özel İş Birliği Teklifi`,
      platform: parsed.data.platform,
      proposedPriceMinorUnits: parsed.data.proposedPriceMinorUnits,
      currency: "TRY",
      deliveryDays: parsed.data.deliveryDays,
      sourceChannel:
        parsed.data.sourceChannel === "CREATOR_INVITE"
          ? "CREATOR_INVITE"
          : "MARKETPLACE",
      brief: parsed.data.brief,
      status: "PENDING_ADMIN_REVIEW",
      createdAt: now,
      updatedAt: now,
    };

    await db.collection("influnex_brandOffers").doc(offer.id).set(offer);

    try {
      await sendBrandOfferAdminEmail({
        offerCode: offer.offerCode,
        advertiserBrandName: offer.advertiserBrandName,
        creatorDisplayName: offer.creatorDisplayName,
        creatorUsername: offer.creatorUsername,
        categoryNameTr: offer.categoryNameTr,
        categoryFloorMinorUnits: offer.categoryFloorMinorUnits,
        proposedPriceMinorUnits: offer.proposedPriceMinorUnits,
        deliveryDays: offer.deliveryDays,
        sourceChannel: offer.sourceChannel,
        brief: offer.brief,
      });
    } catch (mailErr) {
      console.error("[BRAND_OFFER_ADMIN_MAIL_FAILED]", mailErr);
    }

    await recordApiMutationAudit({
      endpoint: "/api/v1/brand-offers",
      actorUid: guard.actorUid,
      actorRole: guard.actorRole,
      action: "CREATE_BRAND_OFFER",
      metadata: {
        offerId: offer.id,
        offerCode: offer.offerCode,
        creatorId: offer.creatorId,
        proposedPriceMinorUnits: offer.proposedPriceMinorUnits,
        categorySlug: offer.categorySlug,
        categoryFloorMinorUnits,
      },
    });

    return NextResponse.json(offer, { status: 201 });
  } catch (err) {
    console.error("[BRAND_OFFER_CREATE_FAILED]", err);
    return NextResponse.json(
      { error: "Teklif kaydedilemedi. Lütfen tekrar deneyin." },
      { status: 500 }
    );
  }
}
