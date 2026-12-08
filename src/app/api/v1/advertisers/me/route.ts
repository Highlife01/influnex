import { NextResponse } from "next/server";
import { z } from "zod";
import {
  normalizePhoneNumber,
  PHONE_VALIDATION_ERROR_TR,
} from "@/lib/contact/phone";
import { getInfluNexAdminServices } from "@/lib/firebase/admin";
import { INFLUNEX_TENANT_ID } from "@/lib/firebase/isolation";
import {
  recordApiMutationAudit,
  verifyApiMutationRequest,
} from "@/lib/security/apiGuard";
import { RequiredPhoneSchema } from "@/lib/validators/schemas";

export const runtime = "nodejs";

const OwnAdvertiserContactSchema = z.object({
  brandName: z.string().trim().min(2).max(120).optional().or(z.literal("")),
  website: z.string().trim().url().max(300).optional().or(z.literal("")),
  phone: RequiredPhoneSchema,
});

export async function POST(req: Request) {
  const guard = await verifyApiMutationRequest(req, {
    endpoint: "/api/v1/advertisers/me",
    action: "UPSERT_OWN_ADVERTISER_CONTACT",
    allowedRoles: ["ADVERTISER", "ADMIN"],
    maxRequestsPerMinute: 15,
  });

  if (!guard.allowed) {
    return NextResponse.json({ error: guard.error }, { status: guard.status });
  }

  try {
    const rawBody = await req.json().catch(() => null);
    const parsed = OwnAdvertiserContactSchema.safeParse(rawBody);
    if (!parsed.success) {
      return NextResponse.json(
        {
          error:
            parsed.error.issues[0]?.message ||
            "Lütfen marka ve telefon bilgilerinizi kontrol edin.",
          issues: parsed.error.issues,
        },
        { status: 400 }
      );
    }

    const normalizedPhone = normalizePhoneNumber(parsed.data.phone);
    if (!normalizedPhone) {
      return NextResponse.json(
        { error: PHONE_VALIDATION_ERROR_TR },
        { status: 400 }
      );
    }

    const services = getInfluNexAdminServices();
    const db = services.firestore;
    const authUser =
      typeof services.auth?.getUser === "function"
        ? await Promise.resolve(services.auth.getUser(guard.actorUid)).catch(
            () => null
          )
        : null;
    const userEmail = authUser?.email?.trim().toLowerCase() || "";
    const cleanBrandName = parsed.data.brandName?.trim() || "";
    const cleanWebsite = parsed.data.website?.trim() || "";
    const now = new Date().toISOString();

    await Promise.all([
      db
        .collection("influnex_advertiserProfiles")
        .doc(guard.actorUid)
        .set(
          {
            advertiserId: guard.actorUid,
            tenantId: INFLUNEX_TENANT_ID,
            phone: normalizedPhone,
            ...(userEmail ? { privateEmail: userEmail } : {}),
            ...(cleanBrandName
              ? { brandName: cleanBrandName, companyName: cleanBrandName }
              : {}),
            ...(cleanWebsite ? { website: cleanWebsite } : {}),
            updatedAt: now,
          },
          { merge: true }
        ),
      db
        .collection("influnex_users")
        .doc(guard.actorUid)
        .set(
          {
            uid: guard.actorUid,
            tenantId: INFLUNEX_TENANT_ID,
            phone: normalizedPhone,
            ...(cleanBrandName ? { displayName: cleanBrandName } : {}),
            updatedAt: now,
          },
          { merge: true }
        ),
    ]);

    await recordApiMutationAudit({
      endpoint: "/api/v1/advertisers/me",
      actorUid: guard.actorUid,
      actorRole: guard.actorRole,
      action: "UPSERT_OWN_ADVERTISER_CONTACT",
      metadata: {
        hasPhone: true,
        hasBrandName: Boolean(cleanBrandName),
      },
    });

    return NextResponse.json({
      ok: true,
      phone: normalizedPhone,
      ...(cleanBrandName ? { brandName: cleanBrandName } : {}),
    });
  } catch (error) {
    console.error("[ADVERTISER_CONTACT_UPSERT_FAILED]", error);
    return NextResponse.json(
      {
        error: "İletişim bilgileri kaydedilirken sunucu hatası oluştu.",
      },
      { status: 500 }
    );
  }
}
