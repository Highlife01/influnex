import { NextResponse } from "next/server";
import {
  BPS_DENOMINATOR,
  PLATFORM_COMMISSION_BPS,
} from "@/lib/finance/commission";
import { normalizeCommissionBpsOverride } from "@/lib/finance/creatorCommission";
import {
  formatIbanDisplay,
  maskIban,
  validateTurkishIban,
} from "@/lib/finance/iban";
import { getInfluNexAdminServices } from "@/lib/firebase/admin";
import { INFLUNEX_TENANT_ID } from "@/lib/firebase/isolation";
import {
  recordApiMutationAudit,
  verifyApiMutationRequest,
  verifyApiTokenRequest,
} from "@/lib/security/apiGuard";
import { CreatorPayoutInfoSchema } from "@/lib/validators/schemas";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(req: Request) {
  const guard = await verifyApiTokenRequest(req, {
    allowedRoles: ["CREATOR", "ADMIN"],
  });
  if (!guard.allowed) {
    return NextResponse.json({ error: guard.error }, { status: guard.status });
  }

  try {
    const db = getInfluNexAdminServices().firestore;
    const snap = await db
      .collection("influnex_privateCreatorProfiles")
      .doc(guard.actorUid)
      .get();
    const data = snap.exists
      ? (snap.data() as Record<string, unknown> | undefined)
      : undefined;
    const rawIban = typeof data?.iban === "string" ? data.iban : "";
    const taxStatus =
      data?.taxStatus === "COMPANY_INVOICE"
        ? "COMPANY_INVOICE"
        : "INDIVIDUAL_WITHHOLDING";
    const overrideBps = normalizeCommissionBpsOverride(
      data?.commissionBpsOverride
    );
    const commissionBps =
      overrideBps === null ? PLATFORM_COMMISSION_BPS : overrideBps;

    return NextResponse.json(
      {
        creatorId: guard.actorUid,
        iban: rawIban,
        formattedIban: rawIban ? formatIbanDisplay(rawIban) : "",
        bankName: typeof data?.bankName === "string" ? data.bankName : "",
        bankAccountHolder:
          typeof data?.bankAccountHolder === "string"
            ? data.bankAccountHolder
            : "",
        taxStatus,
        taxOffice: typeof data?.taxOffice === "string" ? data.taxOffice : "",
        taxNumber: typeof data?.taxNumber === "string" ? data.taxNumber : "",
        commissionBps,
        creatorPayoutBps: BPS_DENOMINATOR - commissionBps,
        isCustomCommission: overrideBps !== null && overrideBps < PLATFORM_COMMISSION_BPS,
        updatedAt: typeof data?.updatedAt === "string" ? data.updatedAt : "",
      },
      { headers: { "Cache-Control": "no-store" } }
    );
  } catch (error) {
    console.error("[CREATOR_PAYOUT_INFO_GET_FAILED]", error);
    return NextResponse.json({ error: "INTERNAL_ERROR" }, { status: 500 });
  }
}

export async function POST(req: Request) {
  const guard = await verifyApiMutationRequest(req, {
    endpoint: "/api/v1/creators/payout-info",
    action: "UPSERT_CREATOR_PAYOUT_INFO",
    allowedRoles: ["CREATOR", "ADMIN"],
    maxRequestsPerMinute: 15,
  });
  if (!guard.allowed) {
    return NextResponse.json({ error: guard.error }, { status: guard.status });
  }

  try {
    const rawBody = await req.json().catch(() => null);
    const parsed = CreatorPayoutInfoSchema.safeParse(rawBody);
    if (!parsed.success) {
      return NextResponse.json(
        {
          error:
            parsed.error.issues[0]?.message ||
            "Lütfen IBAN ve banka hesap bilgilerinizi kontrol edin.",
          issues: parsed.error.issues,
        },
        { status: 400 }
      );
    }

    const ibanCheck = validateTurkishIban(parsed.data.iban);
    if (!ibanCheck.ok) {
      return NextResponse.json({ error: ibanCheck.error }, { status: 400 });
    }

    const now = new Date().toISOString();
    const isCompany = parsed.data.taxStatus === "COMPANY_INVOICE";
    const cleanTaxOffice = isCompany
      ? (parsed.data.taxOffice || "").trim()
      : "";
    const cleanTaxNumber = isCompany
      ? (parsed.data.taxNumber || "").replace(/\D/g, "")
      : "";

    const db = getInfluNexAdminServices().firestore;
    await db
      .collection("influnex_privateCreatorProfiles")
      .doc(guard.actorUid)
      .set(
        {
          creatorId: guard.actorUid,
          tenantId: INFLUNEX_TENANT_ID,
          iban: ibanCheck.iban,
          bankName: parsed.data.bankName.trim(),
          bankAccountHolder: parsed.data.bankAccountHolder.trim(),
          taxStatus: parsed.data.taxStatus,
          taxOffice: cleanTaxOffice,
          taxNumber: cleanTaxNumber,
          updatedAt: now,
        },
        { merge: true }
      );

    await recordApiMutationAudit({
      endpoint: "/api/v1/creators/payout-info",
      actorUid: guard.actorUid,
      actorRole: guard.actorRole,
      action: "UPSERT_CREATOR_PAYOUT_INFO",
      metadata: {
        ibanMasked: maskIban(ibanCheck.iban),
        taxStatus: parsed.data.taxStatus,
      },
    });

    return NextResponse.json({
      ok: true,
      iban: ibanCheck.iban,
      formattedIban: ibanCheck.formatted,
      bankName: parsed.data.bankName.trim(),
      bankAccountHolder: parsed.data.bankAccountHolder.trim(),
      taxStatus: parsed.data.taxStatus,
      taxOffice: cleanTaxOffice,
      taxNumber: cleanTaxNumber,
      updatedAt: now,
    });
  } catch (error) {
    console.error("[CREATOR_PAYOUT_INFO_SAVE_FAILED]", error);
    return NextResponse.json(
      { error: "Ödeme bilgileriniz kaydedilemedi. Lütfen tekrar deneyin." },
      { status: 500 }
    );
  }
}
