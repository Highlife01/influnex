import { NextResponse } from "next/server";
import {
  globalOrderEngine,
  loadOrderFromFirestore,
  syncOrderToFirestore,
} from "../route";
import {
  appendApiMutationAuditLog,
  verifyApiMutationRequest,
  verifyApiTokenRequest,
} from "@/lib/security/apiGuard";
import { OrderStateTransitionInputSchema } from "@/lib/validators/schemas";

async function resolveOrder(orderId: string) {
  const existing = globalOrderEngine.getOrder(orderId);
  if (existing) return existing;

  const fromFirestore = await loadOrderFromFirestore(orderId);
  if (fromFirestore) {
    globalOrderEngine.hydrateOrder(fromFirestore);
    return fromFirestore;
  }
  return undefined;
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
  const order = await resolveOrder(id);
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

  return NextResponse.json({
    order,
    events: globalOrderEngine.getOrderEvents(id),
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

    const order = await resolveOrder(id);
    if (!order) {
      return NextResponse.json({ error: "ORDER_NOT_FOUND" }, { status: 404 });
    }

    const updated = globalOrderEngine.transition(parsed.data);
    await syncOrderToFirestore(updated);

    appendApiMutationAuditLog({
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

    return NextResponse.json({
      order: updated,
      events: globalOrderEngine.getOrderEvents(id),
    });
  } catch (err) {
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
