import crypto from "node:crypto";
import { NextResponse } from "next/server";
import { z } from "zod";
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

const CreateOrderMessageSchema = z.object({
  body: z
    .string()
    .trim()
    .min(1, "Mesaj metni boş olamaz.")
    .max(1200, "Mesaj en fazla 1200 karakter olabilir."),
});

function canAccessOrderMessages(
  actorUid: string,
  actorRole: string,
  advertiserId: string,
  creatorId: string
): boolean {
  if (actorRole === "ADMIN") return true;
  return actorUid === advertiserId || actorUid === creatorId;
}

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
    !canAccessOrderMessages(
      guard.actorUid,
      guard.actorRole,
      order.advertiserId,
      order.creatorId
    )
  ) {
    return NextResponse.json(
      { error: "IDOR_FORBIDDEN_ORDER_ACCESS" },
      { status: 403 }
    );
  }

  try {
    const db = getInfluNexAdminServices().firestore;
    const snap = await db
      .collection("influnex_messages")
      .where("orderId", "==", order.id)
      .get();

    const items = snap.docs
      .map(
        (d) =>
          ({
            id: d.id,
            ...(d.data() as Record<string, unknown>),
          }) as Record<string, unknown>
      )
      .filter((m) => !m.tenantId || m.tenantId === INFLUNEX_TENANT_ID)
      .sort((a, b) =>
        String(a.createdAt || "").localeCompare(String(b.createdAt || ""))
      );

    return NextResponse.json({ items });
  } catch (err) {
    console.error("[ORDER_MESSAGES_GET_FAILED]", err);
    return NextResponse.json(
      { error: "Mesajlar şu an yüklenemedi." },
      { status: 503 }
    );
  }
}

export async function POST(
  req: Request,
  context: { params: Promise<{ id: string }> }
) {
  const guard = await verifyApiMutationRequest(req, {
    endpoint: "/api/v1/orders/[id]/messages",
    action: "CREATE_ORDER_MESSAGE",
    allowedRoles: ["ADVERTISER", "CREATOR", "ADMIN"],
    maxRequestsPerMinute: 30,
  });
  if (!guard.allowed) {
    return NextResponse.json({ error: guard.error }, { status: guard.status });
  }

  const parsed = CreateOrderMessageSchema.safeParse(
    await req.json().catch(() => null)
  );
  if (!parsed.success) {
    return NextResponse.json(
      {
        error: parsed.error.issues[0]?.message || "Geçersiz mesaj içeriği.",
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

  if (
    !canAccessOrderMessages(
      guard.actorUid,
      guard.actorRole,
      order.advertiserId,
      order.creatorId
    )
  ) {
    return NextResponse.json(
      { error: "IDOR_FORBIDDEN_ORDER_ACCESS" },
      { status: 403 }
    );
  }

  const senderName =
    guard.actorRole === "ADMIN"
      ? "InfluNex Yönetimi"
      : guard.actorUid === order.advertiserId
        ? order.advertiserBrandName || "Marka"
        : `@${order.creatorUsername}`;
  const now = new Date().toISOString();
  const msgId = `msg_${Date.now()}_${crypto.randomUUID().slice(0, 8)}`;

  const payload = withTenantIsolation({
    id: msgId,
    orderId: order.id,
    orderCode: order.orderCode,
    participantIds: Array.from(
      new Set([order.advertiserId, order.creatorId, guard.actorUid])
    ),
    senderUid: guard.actorUid,
    senderRole: guard.actorRole,
    senderName,
    body: parsed.data.body,
    createdAt: now,
  });

  try {
    const db = getInfluNexAdminServices().firestore;
    await db.collection("influnex_messages").doc(msgId).set(payload);

    await recordApiMutationAudit({
      endpoint: "/api/v1/orders/[id]/messages",
      actorUid: guard.actorUid,
      actorRole: guard.actorRole,
      action: "CREATE_ORDER_MESSAGE",
      metadata: {
        orderId: order.id,
        orderCode: order.orderCode,
        messageId: msgId,
      },
    });

    return NextResponse.json({ ok: true, message: payload }, { status: 201 });
  } catch (err) {
    console.error("[ORDER_MESSAGES_POST_FAILED]", err);
    return NextResponse.json(
      { error: "Mesaj kaydedilirken hata oluştu." },
      { status: 503 }
    );
  }
}
