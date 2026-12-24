import { NextResponse } from "next/server";
import { z } from "zod";
import { getInfluNexAdminServices } from "@/lib/firebase/admin";
import { INFLUNEX_TENANT_ID } from "@/lib/firebase/isolation";
import {
  applyOrderTransition,
  checkDuplicateBankRefInFirestore,
  OrderConflictError,
  OrderPersistenceError,
  patchOrderIfStatusUnchanged,
} from "@/lib/orders/repository";
import type { OrderRecord } from "@/lib/types/domain";
import { isOwnedReceiptPath } from "@/lib/payments/receiptPath";
import {
  assertReceiptFileExists,
  ReceiptStorageError,
} from "@/lib/payments/receiptStorage";
import {
  recordApiMutationAudit,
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
    receiptFilePath: z
      .string()
      .trim()
      .min(10, "Ödeme bildirimi için dekont dosyası yüklenmelidir.")
      .max(400),
  }),
  z.object({
    action: z.literal("SUBMIT_CREATOR_DELIVERY"),
    orderCode: z.string().trim().min(4).max(80),
    publishUrl: z
      .string()
      .trim()
      .url("Geçerli bir HTTPS yayın veya teslim bağlantısı girin.")
      .regex(/^https:\/\//i, "Geçerli bir HTTPS yayın veya teslim bağlantısı girin.")
      .max(500),
    // The #reklam confirmation must be given explicitly; it is never assumed.
    sponsorDisclosureConfirmed: z.boolean().default(false),
  }),
]);

type OrderDoc = Record<string, unknown>;

function conflict(error: string) {
  return NextResponse.json({ error }, { status: 409 });
}

/** A document the 15-state machine can act on (as opposed to an admin bookkeeping entry). */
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
    const isParticipant = (data: OrderDoc) =>
      guard.actorRole === "ADMIN" ||
      data.advertiserId === guard.actorUid ||
      data.creatorId === guard.actorUid;

    // Locate the order by document ID, then by order code among the caller's own orders.
    let targetDocRef = ordersCol.doc(input.orderCode);
    let targetSnap = await targetDocRef.get();
    if (!targetSnap.exists) {
      const byCodeSnap = await ordersCol
        .where("orderCode", "==", input.orderCode)
        .get();
      const candidates = byCodeSnap.docs.filter((d) =>
        isParticipant(d.data() as OrderDoc)
      );
      const matchedDoc = candidates[0];
      if (!matchedDoc) {
        return NextResponse.json(
          { error: "Sipariş bulunamadı." },
          { status: 404 }
        );
      }
      if (candidates.length > 1) {
        return conflict(
          `${input.orderCode} kodu birden fazla kayıtta bulunuyor. Lütfen yöneticiye bildirin.`
        );
      }
      targetSnap = matchedDoc;
      targetDocRef = ordersCol.doc(matchedDoc.id);
    }

    const orderData = targetSnap.data() as OrderDoc;
    if (orderData.tenantId && orderData.tenantId !== INFLUNEX_TENANT_ID) {
      return NextResponse.json({ error: "ORDER_NOT_FOUND" }, { status: 404 });
    }

    const currentStatus = String(
      orderData.status || orderData.state || "PAYMENT_PENDING"
    );
    const engineOrder = toEngineOrder(orderData);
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

      // A payment reference belongs to an unpaid order only; it can never rewind a later stage.
      const awaitingPayment =
        currentStatus === "PAYMENT_PENDING" ||
        (currentStatus === "PAYMENT_REVIEW" && !orderData.bankTransactionRef);
      if (!awaitingPayment) {
        return conflict(
          "Bu sipariş için ödeme bildirimi zaten yapılmış veya sipariş ödeme aşamasını geçmiş."
        );
      }

      const cleanRef = input.bankTransactionRef.trim().toUpperCase();
      if (await checkDuplicateBankRefInFirestore(cleanRef, targetSnap.id)) {
        return conflict(
          `"${cleanRef}" banka işlem referansı başka bir siparişte kullanılmış.`
        );
      }

      const receiptPath = input.receiptFilePath.trim();
      const advertiserId = String(orderData.advertiserId || "");
      if (!isOwnedReceiptPath(receiptPath, advertiserId, targetSnap.id)) {
        return NextResponse.json(
          {
            error:
              "Ödeme bildirimi için bu siparişe ait dekont dosyası yüklenmelidir.",
          },
          { status: 400 }
        );
      }
      try {
        await assertReceiptFileExists(receiptPath);
      } catch (error) {
        if (error instanceof ReceiptStorageError) {
          return NextResponse.json({ error: error.message }, { status: 503 });
        }
        return NextResponse.json(
          {
            error:
              error instanceof Error
                ? error.message
                : "Yüklenen dekont dosyası bulunamadı.",
          },
          { status: 400 }
        );
      }

      if (engineOrder && currentStatus === "PAYMENT_PENDING") {
        await applyOrderTransition(engineOrder, {
          actorId: engineOrder.advertiserId,
          actorRole: "ADVERTISER",
          targetStatus: "PAYMENT_REVIEW",
          reason: `Banka havalesi / FAST dekontu ve referans bildirildi: ${cleanRef}`,
          bankTransactionRef: cleanRef,
          receiptFilePath: receiptPath,
        });
      } else {
        // Hand-recorded entry, or a review that still lacks a reference.
        await patchOrderIfStatusUnchanged(
          targetDocRef.id,
          currentStatus,
          {
            bankTransactionRef: cleanRef,
            receiptFilePath: receiptPath,
            status: "PAYMENT_REVIEW",
            state: "PAYMENT_REVIEW",
            updatedAt: now,
          },
          {
            claimBankRef: cleanRef,
            actorUid: guard.actorUid,
            actorRole: guard.actorRole,
            eventReason: `Banka havalesi / FAST dekont referansı bildirildi: ${cleanRef}`,
          }
        );
      }

      await recordApiMutationAudit({
        endpoint: "/api/v1/orders/user-action",
        actorUid: guard.actorUid,
        actorRole: guard.actorRole,
        action: "SUBMIT_BANK_REF",
        metadata: { orderCode: input.orderCode },
      });

      return NextResponse.json({
        ok: true,
        orderCode: input.orderCode,
        bankTransactionRef: cleanRef,
        receiptFilePath: receiptPath,
        state: "PAYMENT_REVIEW",
        status: "PAYMENT_REVIEW",
      });
    }

    // SUBMIT_CREATOR_DELIVERY: the creator reports the live post. This is the
    // PUBLISHED step of the workflow; the brand or an admin completes the order.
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
    if (!engineOrder) {
      return conflict(
        "Bu sipariş kaydı için teslim onayı yönetici tarafından yapılır."
      );
    }
    if (currentStatus !== "CONTENT_APPROVED") {
      return conflict(
        "Yayın bağlantısı, marka taslağı onayladıktan sonra gönderilebilir."
      );
    }

    const { order: published } = await applyOrderTransition(engineOrder, {
      actorId: engineOrder.creatorId,
      actorRole: "CREATOR",
      targetStatus: "PUBLISHED",
      reason: "Canlı yayın bağlantısı #reklam etiketi onayıyla gönderildi.",
      publishedPostUrl: input.publishUrl,
      sponsorDisclosureConfirmed: true,
    });

    await recordApiMutationAudit({
      endpoint: "/api/v1/orders/user-action",
      actorUid: guard.actorUid,
      actorRole: guard.actorRole,
      action: "SUBMIT_CREATOR_DELIVERY",
      metadata: { orderCode: input.orderCode, publishUrl: input.publishUrl },
    });

    return NextResponse.json({
      ok: true,
      orderCode: input.orderCode,
      state: published.status,
      status: published.status,
    });
  } catch (error) {
    if (error instanceof OrderConflictError) {
      return conflict(error.message);
    }
    if (error instanceof OrderPersistenceError || error instanceof ReceiptStorageError) {
      console.error("[ORDER_USER_ACTION_PERSIST_FAILED]", error);
      return NextResponse.json({ error: error.message }, { status: 503 });
    }
    // Engine guards describe a rejected step in a bracketed code.
    if (error instanceof Error && error.message.startsWith("[")) {
      return NextResponse.json({ error: error.message }, { status: 400 });
    }
    console.error("[ORDER_USER_ACTION_FAILED]", error);
    return NextResponse.json(
      { error: "Sipariş güncellenirken sunucu hatası oluştu." },
      { status: 500 }
    );
  }
}
