import { NextResponse } from "next/server";
import { marketplaceStore } from "@/lib/data/marketplaceStore";
import { getInfluNexAdminServices } from "@/lib/firebase/admin";
import { INFLUNEX_TENANT_ID } from "@/lib/firebase/isolation";
import { OrderStateMachineEngine } from "@/lib/orders/stateMachine";
import {
  appendApiMutationAuditLog,
  verifyApiMutationRequest,
} from "@/lib/security/apiGuard";
import type { CreatorServiceRecord, OrderRecord } from "@/lib/types/domain";
import { OrderCreateInputSchema } from "@/lib/validators/schemas";

export const globalOrderEngine = new OrderStateMachineEngine();

export async function loadOrderFromFirestore(
  orderId: string
): Promise<OrderRecord | null> {
  try {
    const db = getInfluNexAdminServices().firestore;
    if (typeof db?.collection !== "function") return null;
    const snap = await db.collection("influnex_orders").doc(orderId).get();
    if (!snap.exists) return null;
    const data = snap.data() as Partial<OrderRecord> | undefined;
    if (!data?.id || !data.advertiserId || !data.creatorId || !data.snapshot) {
      return null;
    }
    return data as OrderRecord;
  } catch {
    return null;
  }
}

export async function syncOrderToFirestore(order: OrderRecord): Promise<void> {
  try {
    const db = getInfluNexAdminServices().firestore;
    if (typeof db?.collection !== "function") return;
    await db
      .collection("influnex_orders")
      .doc(order.id)
      .set({ ...order, tenantId: INFLUNEX_TENANT_ID }, { merge: true });
  } catch {
    // Non-fatal in unit tests / offline mode without Admin SDK ADC
  }
}

async function resolveActiveService(
  serviceId: string
): Promise<CreatorServiceRecord | undefined> {
  const fromCatalog = marketplaceStore.getServiceById(serviceId);
  if (fromCatalog) return fromCatalog;

  try {
    const db = getInfluNexAdminServices().firestore;
    if (typeof db?.collection !== "function") return undefined;
    const snap = await db.collection("influnex_services").doc(serviceId).get();
    if (!snap.exists) return undefined;
    const data = snap.data() as CreatorServiceRecord | undefined;
    if (data && data.id && data.creatorId) return data;
  } catch {
    return undefined;
  }
  return undefined;
}

export async function POST(req: Request) {
  const guard = await verifyApiMutationRequest(req, {
    endpoint: "/api/v1/orders",
    action: "CREATE_ORDER",
    allowedRoles: ["ADVERTISER", "ADMIN"],
    maxRequestsPerMinute: 15,
  });

  if (!guard.allowed) {
    return NextResponse.json({ error: guard.error }, { status: guard.status });
  }

  try {
    const body = await req.json();
    const parsed = OrderCreateInputSchema.safeParse({
      ...body,
      advertiserId: guard.actorUid,
    });
    if (!parsed.success) {
      return NextResponse.json(
        { error: "VALIDATION_ERROR", issues: parsed.error.issues },
        { status: 400 }
      );
    }

    if (parsed.data.sourceType === "DIRECT_SERVICE") {
      if (!parsed.data.serviceId) {
        return NextResponse.json(
          { error: "SERVICE_ID_REQUIRED" },
          { status: 400 }
        );
      }
      const service = await resolveActiveService(parsed.data.serviceId);
      if (!service || !service.isActive) {
        return NextResponse.json(
          { error: "SERVICE_NOT_FOUND_OR_INACTIVE" },
          { status: 404 }
        );
      }

      const order = globalOrderEngine.createOrder({
        sourceType: "DIRECT_SERVICE",
        advertiserId: guard.actorUid,
        advertiserBrandName: parsed.data.advertiserBrandName,
        creatorId: service.creatorId,
        creatorUsername: service.creatorUsername,
        serviceId: service.id,
        serviceTitle: service.titleTr,
        platform: service.platform,
        grossAmountMinorUnits: service.priceMinorUnits,
        deliveryDays: service.deliveryDays,
        maxRevisions: service.revisionCount,
        usageRights: service.usageRightsTr,
        paidAdsReuseAllowed: service.paidAdsReuseAllowed,
        acceptedTermsVersion: parsed.data.acceptedTermsVersion,
      });

      await syncOrderToFirestore(order);

      appendApiMutationAuditLog({
        endpoint: "/api/v1/orders",
        actorUid: guard.actorUid,
        actorRole: guard.actorRole,
        action: "CREATE_ORDER",
        metadata: {
          orderId: order.id,
          orderCode: order.orderCode,
          grossAmountMinorUnits: order.snapshot.grossAmountMinorUnits,
        },
      });

      return NextResponse.json(order, { status: 201 });
    }

    return NextResponse.json(
      { error: "UNSUPPORTED_ORDER_SOURCE" },
      { status: 400 }
    );
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "ORDER_CREATE_ERROR" },
      { status: 400 }
    );
  }
}
