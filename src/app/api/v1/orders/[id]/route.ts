import { NextResponse } from "next/server";
import {
  applyOrderTransition,
  OrderConflictError,
  OrderPersistenceError,
  resolveOrderEventsMerged,
  resolveOrderWithSync,
} from "@/lib/orders/repository";
import { ReceiptStorageError } from "@/lib/payments/receiptStorage";
import {
  recordApiMutationAudit,
  verifyApiMutationRequest,
  verifyApiTokenRequest,
} from "@/lib/security/apiGuard";
import { OrderStateTransitionInputSchema } from "@/lib/validators/schemas";

export const runtime = "nodejs";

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

  // Enforce strict IDOR check using ONLY the Firebase-verified actorUid and actorRole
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

  const events = await resolveOrderEventsMerged(order.id);
  return NextResponse.json({
    order,
    events,
  });
}

export async function POST(
  req: Request,
  context: { params: Promise<{ id: string }> }
) {
  const guard = await verifyApiMutationRequest(req, {
    endpoint: "/api/v1/orders/[id]",
    action: "ORDER_STATE_TRANSITION",
    allowedRoles: ["ADVERTISER", "CREATOR", "ADMIN"],
    maxRequestsPerMinute: 30,
  });

  if (!guard.allowed) {
    return NextResponse.json({ error: guard.error }, { status: guard.status });
  }

  try {
    const { id } = await context.params;
    const rawBody = await req.json().catch(() => null);
    if (!rawBody || typeof rawBody !== "object") {
      return NextResponse.json(
        { error: "VALIDATION_ERROR", issues: [] },
        { status: 400 }
      );
    }

    // Never trust client-supplied actorId or actorRole; overwrite from verified token
    const parsed = OrderStateTransitionInputSchema.safeParse({
      ...(rawBody as Record<string, unknown>),
      orderId: id,
      actorId: guard.actorUid,
      actorRole: guard.actorRole,
    });

    if (!parsed.success) {
      return NextResponse.json(
        { error: "VALIDATION_ERROR", issues: parsed.error.issues },
        { status: 400 }
      );
    }

    const order = await resolveOrderWithSync(decodeURIComponent(id || "").trim());
    if (!order) {
      return NextResponse.json({ error: "ORDER_NOT_FOUND" }, { status: 404 });
    }

    const { order: updated } = await applyOrderTransition(order, parsed.data);

    await recordApiMutationAudit({
      endpoint: "/api/v1/orders/[id]",
      actorUid: guard.actorUid,
      actorRole: guard.actorRole,
      action: `ORDER_TRANSITION_${parsed.data.targetStatus}`,
      metadata: {
        orderId: updated.id,
        orderCode: updated.orderCode,
        status: updated.status,
      },
    });

    const mergedEvents = await resolveOrderEventsMerged(updated.id);
    return NextResponse.json({
      order: updated,
      events: mergedEvents,
    });
  } catch (err) {
    if (err instanceof OrderConflictError) {
      return NextResponse.json({ error: err.message }, { status: 409 });
    }
    if (err instanceof OrderPersistenceError || err instanceof ReceiptStorageError) {
      console.error("[ORDER_TRANSITION_PERSIST_FAILED]", err);
      return NextResponse.json({ error: err.message }, { status: 503 });
    }
    const message =
      err instanceof Error ? err.message : "ORDER_TRANSITION_ERROR";
    const status =
      message.includes("[IDOR_BLOCKED]") ||
      message.includes("[UNAUTHORIZED_ROLE_TRANSITION]") ||
      message.includes("[IDOR_FORBIDDEN]") ||
      message.includes("[RBAC_FORBIDDEN]")
        ? 403
        : message.includes("[ORDER_NOT_FOUND]")
          ? 404
          : 400;
    return NextResponse.json({ error: message }, { status });
  }
}
