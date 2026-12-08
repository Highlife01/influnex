import { NextResponse } from "next/server";
import { z } from "zod";
import {
  resolveDefaultServiceTypeSlug,
  syncCreatorStartingPrice,
} from "@/lib/data/creatorServices";
import { invalidateLiveStoreCache } from "@/lib/data/liveStore";
import { getInfluNexAdminServices } from "@/lib/firebase/admin";
import { INFLUNEX_TENANT_ID } from "@/lib/firebase/isolation";
import {
  MAX_TL_AMOUNT,
  MIN_LISTING_PRICE_TL,
} from "@/lib/finance/tlAmountInput";
import {
  recordApiMutationAudit,
  verifyApiMutationRequest,
} from "@/lib/security/apiGuard";
import type { CreatorServiceRecord } from "@/lib/types/domain";
import { SupportedPlatformSchema } from "@/lib/validators/schemas";

export const runtime = "nodejs";

const ServicePackageUpsertSchema = z.object({
  id: z
    .string()
    .trim()
    .regex(/^[a-zA-Z0-9_-]+$/)
    .min(3)
    .max(128)
    .optional(),
  creatorId: z.string().trim().min(3).max(128).optional(),
  title: z
    .string()
    .trim()
    .min(2, "Paket başlığı en az 2 karakter olmalıdır.")
    .max(140),
  platform: SupportedPlatformSchema,
  priceMinorUnits: z
    .number()
    .int()
    .min(
      MIN_LISTING_PRICE_TL * 100,
      `Paket fiyatı en az ${MIN_LISTING_PRICE_TL} TL olmalıdır.`
    )
    .max(MAX_TL_AMOUNT * 100),
  deliveryDays: z.number().int().min(1).max(60).default(3),
  revisionCount: z.number().int().min(0).max(10).default(1),
  usageScope: z
    .string()
    .trim()
    .min(2)
    .max(400)
    .default("Organik Paylaşım + Dijital Kullanım"),
  isActive: z.boolean().default(true),
});

const ServicePackageDeleteSchema = z.object({
  serviceId: z
    .string()
    .trim()
    .regex(/^[a-zA-Z0-9_-]+$/)
    .min(3)
    .max(128),
});

export async function POST(req: Request) {
  const guard = await verifyApiMutationRequest(req, {
    endpoint: "/api/v1/services",
    action: "UPSERT_CREATOR_SERVICE",
    allowedRoles: ["CREATOR", "ADMIN"],
    maxRequestsPerMinute: 20,
  });

  if (!guard.allowed) {
    return NextResponse.json({ error: guard.error }, { status: guard.status });
  }

  const rawBody = (await req.json().catch(() => null)) as Record<
    string,
    unknown
  > | null;
  const parsed = ServicePackageUpsertSchema.safeParse(rawBody);
  if (!parsed.success) {
    return NextResponse.json(
      {
        error:
          parsed.error.issues[0]?.message ||
          "Hizmet paketi bilgileri geçersiz.",
        issues: parsed.error.issues,
      },
      { status: 400 }
    );
  }

  try {
    const input = parsed.data;
    const db = getInfluNexAdminServices().firestore;
    const targetCreatorId =
      guard.actorRole === "ADMIN" && input.creatorId
        ? input.creatorId
        : guard.actorUid;

    const profileSnap = await db
      .collection("influnex_publicCreatorProfiles")
      .doc(targetCreatorId)
      .get();
    if (!profileSnap.exists) {
      return NextResponse.json(
        {
          error:
            "CREATOR_PROFILE_REQUIRED: Paket eklemeden önce yayıncı profilinizi tamamlayıp kaydedin.",
        },
        { status: 403 }
      );
    }

    const profileData = (profileSnap.data() || {}) as Record<string, unknown>;
    if (
      profileData.tenantId &&
      profileData.tenantId !== INFLUNEX_TENANT_ID
    ) {
      return NextResponse.json({ error: "FORBIDDEN_TENANT" }, { status: 403 });
    }
    if (profileData.status === "SUSPENDED" && guard.actorRole !== "ADMIN") {
      return NextResponse.json(
        { error: "SUSPENDED_CREATOR: Hesabınız askıda olduğu için paket eklenemez." },
        { status: 403 }
      );
    }

    const creatorUsername = String(profileData.username || "")
      .trim()
      .toLowerCase()
      .replace(/^@/, "");
    if (!creatorUsername) {
      return NextResponse.json(
        {
          error:
            "CREATOR_PROFILE_REQUIRED: Geçerli bir kullanıcı adıyla profilinizi kaydedin.",
        },
        { status: 403 }
      );
    }

    const serviceId =
      input.id || `srv_${Date.now()}_${crypto.randomUUID().slice(0, 6)}`;
    const serviceRef = db.collection("influnex_services").doc(serviceId);
    const existingSnap = await serviceRef.get();
    if (existingSnap.exists) {
      const existingData = (existingSnap.data() || {}) as Record<
        string,
        unknown
      >;
      if (
        guard.actorRole !== "ADMIN" &&
        existingData.creatorId !== guard.actorUid
      ) {
        return NextResponse.json({ error: "FORBIDDEN" }, { status: 403 });
      }
    }

    const now = new Date().toISOString();
    const service: CreatorServiceRecord = {
      id: serviceId,
      tenantId: INFLUNEX_TENANT_ID,
      creatorId: targetCreatorId,
      creatorUsername,
      titleTr: input.title,
      titleEn: input.title,
      serviceTypeSlug: resolveDefaultServiceTypeSlug(input.platform),
      platform: input.platform,
      descriptionTr: `${input.title} — ${input.usageScope}`,
      descriptionEn: `${input.title} — ${input.usageScope}`,
      priceMinorUnits: input.priceMinorUnits,
      currency: "TRY",
      deliveryDays: input.deliveryDays,
      revisionCount: input.revisionCount,
      postRetentionDays: 365,
      usageRightsTr: input.usageScope,
      usageRightsEn: input.usageScope,
      paidAdsReuseAllowed: input.platform === "UGC",
      usageDurationDays: 30,
      exclusivityTermsTr: "Kategori münhasırlığı yok",
      isUgcService: input.platform === "UGC",
      isActive: input.isActive,
      updatedAt: now,
    };

    await serviceRef.set(service, { merge: true });
    const startingPriceMinorUnits = await syncCreatorStartingPrice(
      db,
      targetCreatorId,
      now
    );
    invalidateLiveStoreCache();

    await recordApiMutationAudit({
      endpoint: "/api/v1/services",
      actorUid: guard.actorUid,
      actorRole: guard.actorRole,
      action: "UPSERT_CREATOR_SERVICE",
      metadata: {
        serviceId: service.id,
        creatorId: targetCreatorId,
        priceMinorUnits: service.priceMinorUnits,
        startingPriceMinorUnits,
      },
    });

    return NextResponse.json(
      {
        ok: true,
        service,
        startingPriceMinorUnits,
      },
      { status: existingSnap.exists ? 200 : 201 }
    );
  } catch (error) {
    console.error("[SERVICE_UPSERT_FAILED]", error);
    return NextResponse.json(
      {
        error:
          "Hizmet paketi kaydedilemedi. Lütfen birkaç dakika sonra tekrar deneyin.",
      },
      { status: 500 }
    );
  }
}

export async function DELETE(req: Request) {
  const guard = await verifyApiMutationRequest(req, {
    endpoint: "/api/v1/services",
    action: "DELETE_CREATOR_SERVICE",
    allowedRoles: ["CREATOR", "ADMIN"],
    maxRequestsPerMinute: 20,
  });

  if (!guard.allowed) {
    return NextResponse.json({ error: guard.error }, { status: guard.status });
  }

  const rawBody = (await req.json().catch(() => null)) as Record<
    string,
    unknown
  > | null;
  const queryId = new URL(req.url).searchParams.get("id") || undefined;
  const parsed = ServicePackageDeleteSchema.safeParse({
    serviceId: rawBody?.serviceId || rawBody?.id || queryId || "",
  });

  if (!parsed.success) {
    return NextResponse.json(
      { error: "VALIDATION_ERROR", issues: parsed.error.issues },
      { status: 400 }
    );
  }

  try {
    const db = getInfluNexAdminServices().firestore;
    const serviceRef = db
      .collection("influnex_services")
      .doc(parsed.data.serviceId);
    const snap = await serviceRef.get();
    if (!snap.exists) {
      return NextResponse.json(
        { error: "SERVICE_NOT_FOUND" },
        { status: 404 }
      );
    }

    const existing = (snap.data() || {}) as Record<string, unknown>;
    if (existing.tenantId && existing.tenantId !== INFLUNEX_TENANT_ID) {
      return NextResponse.json({ error: "FORBIDDEN_TENANT" }, { status: 403 });
    }
    const ownerCreatorId = String(existing.creatorId || "");
    if (guard.actorRole !== "ADMIN" && ownerCreatorId !== guard.actorUid) {
      return NextResponse.json({ error: "FORBIDDEN" }, { status: 403 });
    }

    await serviceRef.delete();
    const now = new Date().toISOString();
    const startingPriceMinorUnits = await syncCreatorStartingPrice(
      db,
      ownerCreatorId,
      now
    );
    invalidateLiveStoreCache();

    await recordApiMutationAudit({
      endpoint: "/api/v1/services",
      actorUid: guard.actorUid,
      actorRole: guard.actorRole,
      action: "DELETE_CREATOR_SERVICE",
      metadata: {
        serviceId: parsed.data.serviceId,
        creatorId: ownerCreatorId,
        startingPriceMinorUnits,
      },
    });

    return NextResponse.json({
      ok: true,
      deletedServiceId: parsed.data.serviceId,
      startingPriceMinorUnits,
    });
  } catch (error) {
    console.error("[SERVICE_DELETE_FAILED]", error);
    return NextResponse.json(
      {
        error:
          "Hizmet paketi silinemedi. Lütfen birkaç dakika sonra tekrar deneyin.",
      },
      { status: 500 }
    );
  }
}
