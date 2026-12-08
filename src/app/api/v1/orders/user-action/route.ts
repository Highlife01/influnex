import { NextResponse } from "next/server";
import { z } from "zod";
import { invalidateLiveStoreCache } from "@/lib/data/liveStore";
import { getInfluNexAdminServices } from "@/lib/firebase/admin";
import { INFLUNEX_TENANT_ID } from "@/lib/firebase/isolation";
import {
  globalOrderEngine,
  persistOrderAndEffects,
} from "@/lib/orders/repository";
import type { OrderRecord } from "@/lib/types/domain";
import {
  appendApiMutationAuditLog,
  verifyApiMutationRequest,
} from "@/lib/security/apiGuard";

export const runtime = "nodejs";

const OrderUserActionSchema = z.discriminatedUnion("action", [
  z.object({
    action: z.literal("SUBMIT_BANK_REF"),
    orderCode: z.string().trim().min(4).max(80),
    bankTransactionRef: z
      .string()
      .trim()
      .min(4, "Banka dekont / FAST referans numarası en az 4 karakter olmalıdır.")
      .max(120),
  }),
  z.object({
    action: z.literal("SUBMIT_CREATOR_DELIVERY"),
    orderCode: z.string().trim().min(4).max(80),
    publishUrl: z
      .string()
      .trim()
      .url("Geçerli bir HTTPS yayın veya teslim bağlantısı girin.")
      .max(500),
    sponsorDisclosureConfirmed: z.boolean().default(true),
  }),
]);

export async function POST(req: Request) {
  const guard = await verifyApiMutationRequest(req, {
    endpoint: "/api/v1/orders/user-action",
    action: "ORDER_USER_ACTION",
    allowedRoles: ["ADVERTISER", "CREATOR", "ADMIN"],
    maxRequestsPerMinute: 25,
  });

  if (!guard.allowed) {
    return NextResponse.json({ error: guard.error }, { status: guard.status });
  }

  const parsed = OrderUserActionSchema.safeParse(
    await req.json().catch(() => null)
  );
  if (!parsed.success) {
    return NextResponse.json(
      {
        error:
          parsed.error.issues[0]?.message ||
          "Lütfen girdiğiniz bilgileri kontrol edin.",
        issues: parsed.error.issues,
      },
      { status: 400 }
    );
  }

  try {
    const db = getInfluNexAdminServices().firestore;
    const ordersCol = db.collection("influnex_orders");
    const input = parsed.data;

    // Locate order by doc ID or orderCode field
    let targetDocRef = ordersCol.doc(input.orderCode);
    let targetSnap = await targetDocRef.get();
    if (!targetSnap.exists) {
      const byCodeSnap = await ordersCol
        .where("orderCode", "==", input.orderCode)
        .get();
      if (byCodeSnap.empty) {
        return NextResponse.json(
          { error: "Sipariş bulunamadı." },
          { status: 404 }
        );
      }
      const matchedDoc = byCodeSnap.docs[0];
      if (!matchedDoc) {
        return NextResponse.json(
          { error: "Sipariş bulunamadı." },
          { status: 404 }
        );
      }
      targetSnap = matchedDoc;
      targetDocRef = ordersCol.doc(matchedDoc.id);
    }

    const orderData = targetSnap.data() as Record<string, unknown>;
    if (orderData.tenantId && orderData.tenantId !== INFLUNEX_TENANT_ID) {
      return NextResponse.json({ error: "ORDER_NOT_FOUND" }, { status: 404 });
    }

    const now = new Date().toISOString();

    if (input.action === "SUBMIT_BANK_REF") {
      if (
        guard.actorRole !== "ADMIN" &&
        orderData.advertiserId !== guard.actorUid
      ) {
        return NextResponse.json(
          { error: "Bu siparişe yalnızca siparişi açan marka dekont ekleyebilir." },
          { status: 403 }
        );
      }

      // Check duplicate bankTransactionRef across orders
      const cleanRef = input.bankTransactionRef.trim();
      const dupSnap = await ordersCol
        .where("bankTransactionRef", "==", cleanRef)
        .get();
      const usedElsewhere = dupSnap.docs.some((d) => d.id !== targetSnap.id);
      if (usedElsewhere) {
        return NextResponse.json(
          {
            error: `"${cleanRef}" banka işlem referansı başka bir siparişte kullanılmış.`,
          },
          { status: 409 }
        );
      }

      await targetDocRef.set(
        {
          bankTransactionRef: cleanRef,
          status: "PAYMENT_REVIEW",
          state: "PAYMENT_REVIEW",
          updatedAt: now,
        },
        { merge: true }
      );

      if (
        orderData.id &&
        orderData.snapshot &&
        guard.actorRole === "ADVERTISER" &&
        orderData.status === "PAYMENT_PENDING"
      ) {
        const hydrated = {
          ...(orderData as unknown as OrderRecord),
          revisionsUsed: Number(orderData.revisionsUsed ?? 0),
          sponsorDisclosureTagVerified: Boolean(
            orderData.sponsorDisclosureTagVerified
          ),
        };
        globalOrderEngine.hydrateOrder(hydrated, true);
        const prevEventCount = globalOrderEngine.getOrderEvents(hydrated.id).length;
        try {
          const transitioned = globalOrderEngine.transition({
            orderId: hydrated.id,
            actorId: guard.actorUid,
            actorRole: "ADVERTISER",
            targetStatus: "PAYMENT_REVIEW",
            reason: `Banka havalesi / FAST dekont referansı bildirildi: ${cleanRef}`,
            receiptFilePath:
              typeof orderData.receiptFilePath === "string" &&
              orderData.receiptFilePath.startsWith("influnex/private/receipts/")
                ? orderData.receiptFilePath
                : `influnex/private/receipts/${hydrated.advertiserId}/${hydrated.orderCode}-bankref.txt`,
            bankTransactionRef: cleanRef,
          });
          transitioned.bankTransactionRef = cleanRef;
          await persistOrderAndEffects({
            order: transitioned,
            events: globalOrderEngine
              .getOrderEvents(hydrated.id)
              .slice(prevEventCount),
          });
        } catch {
          // Direct Firestore update above already saved PAYMENT_REVIEW ref
        }
      }
      invalidateLiveStoreCache("influnex_orders");

      appendApiMutationAuditLog({
        endpoint: "/api/v1/orders/user-action",
        actorUid: guard.actorUid,
        actorRole: guard.actorRole,
        action: "SUBMIT_BANK_REF",
        metadata: { orderCode: input.orderCode },
      });

      return NextResponse.json({
        ok: true,
        orderCode: input.orderCode,
        state: "PAYMENT_REVIEW",
      });
    }

    // SUBMIT_CREATOR_DELIVERY
    if (
      guard.actorRole !== "ADMIN" &&
      orderData.creatorId !== guard.actorUid
    ) {
      return NextResponse.json(
        { error: "Bu siparişe yalnızca atanan içerik üreticisi teslimat yapabilir." },
        { status: 403 }
      );
    }
    if (!input.sponsorDisclosureConfirmed) {
      return NextResponse.json(
        { error: "Ticaret Bakanlığı #reklam / #işbirliği etiketi onayı zorunludur." },
        { status: 400 }
      );
    }

    await targetDocRef.set(
      {
        publishUrl: input.publishUrl,
        publishedPostUrl: input.publishUrl,
        submittedContentUrl: input.publishUrl,
        adDisclosureVerified: true,
        sponsorDisclosureConfirmed: true,
        status: "COMPLETED",
        state: "COMPLETED",
        updatedAt: now,
      },
      { merge: true }
    );
    invalidateLiveStoreCache("influnex_orders");

    appendApiMutationAuditLog({
      endpoint: "/api/v1/orders/user-action",
      actorUid: guard.actorUid,
      actorRole: guard.actorRole,
      action: "SUBMIT_CREATOR_DELIVERY",
      metadata: { orderCode: input.orderCode, publishUrl: input.publishUrl },
    });

    return NextResponse.json({
      ok: true,
      orderCode: input.orderCode,
      state: "COMPLETED",
    });
  } catch (error) {
    return NextResponse.json(
      {
        error:
          error instanceof Error
            ? error.message
            : "Sipariş güncellenirken sunucu hatası oluştu.",
      },
      { status: 500 }
    );
  }
}
