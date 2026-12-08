import { invalidateLiveStoreCache } from "@/lib/data/liveStore";
import { getInfluNexAdminServices } from "@/lib/firebase/admin";
import { INFLUNEX_TENANT_ID } from "@/lib/firebase/isolation";
import { OrderStateMachineEngine } from "@/lib/orders/stateMachine";
import type {
  FinancialLedgerEntry,
  OrderEventRecord,
  OrderRecord,
  OrderStatus,
} from "@/lib/types/domain";

export const globalOrderEngine = new OrderStateMachineEngine();

export type AdminLedgerStateBucket =
  | "PAYMENT_PENDING"
  | "PAYMENT_REVIEW"
  | "PAID"
  | "COMPLETED"
  | "PAYOUT_COMPLETED";

export function mapOrderStatusToAdminLedgerState(
  status: OrderStatus
): AdminLedgerStateBucket {
  switch (status) {
    case "PAYMENT_PENDING":
      return "PAYMENT_PENDING";
    case "PAID":
    case "IN_PROGRESS":
    case "CONTENT_SUBMITTED":
    case "REVISION_REQUESTED":
    case "CONTENT_APPROVED":
    case "PUBLISHED":
      return "PAID";
    case "COMPLETED":
    case "PAYOUT_PENDING":
      return "COMPLETED";
    case "PAYOUT_COMPLETED":
      return "PAYOUT_COMPLETED";
    default:
      return "PAYMENT_REVIEW";
  }
}

function stripUndefinedDeep<T>(value: T): T {
  if (Array.isArray(value)) {
    return value.map((item) => stripUndefinedDeep(item)) as unknown as T;
  }
  if (value && typeof value === "object") {
    const out: Record<string, unknown> = {};
    for (const [k, v] of Object.entries(value as Record<string, unknown>)) {
      if (v !== undefined) {
        out[k] = stripUndefinedDeep(v);
      }
    }
    return out as T;
  }
  return value;
}

function buildOrderFirestorePayload(order: OrderRecord): Record<string, unknown> {
  const grossTl = Math.round(order.snapshot.grossAmountMinorUnits / 100);
  const ledgerState = mapOrderStatusToAdminLedgerState(order.status);

  return stripUndefinedDeep({
    ...order,
    tenantId: INFLUNEX_TENANT_ID,
    brandName: order.advertiserBrandName,
    creatorName: `@${order.creatorUsername}`,
    serviceTitle: order.snapshot.serviceTitle,
    grossTl,
    bankTransactionRef: order.bankTransactionRef || "",
    state: ledgerState,
    adDisclosureVerified: Boolean(order.sponsorDisclosureTagVerified),
    publishUrl: order.publishedPostUrl || order.submittedContentUrl || "",
  });
}

function sanitizeDocId(raw: string): string {
  return raw.replace(/[^a-zA-Z0-9_-]/g, "_").slice(0, 120);
}

/**
 * Allocates a collision-free sequential order code (`INF-YYYY-XXXXXX`) across
 * Cloud Run instances via Firestore atomic counter transaction.
 * Falls back to in-memory sequence counter when Admin SDK / Firestore is offline.
 */
export async function allocateNextOrderCode(year = 2026): Promise<string> {
  try {
    const db = getInfluNexAdminServices().firestore;
    if (
      typeof db?.collection !== "function" ||
      typeof db?.runTransaction !== "function"
    ) {
      return globalOrderEngine.generateOrderCode(year);
    }

    const counterRef = db.collection("influnex_counters").doc(`orders_${year}`);
    const ordersCol = db.collection("influnex_orders");

    // Seed baseline from existing orders on first transaction setup so codes never collide
    let seedMax = 0;
    try {
      const existingSnap = await ordersCol.get();
      const prefix = `INF-${year}-`;
      for (const doc of existingSnap.docs) {
        const data = doc.data() as { orderCode?: unknown };
        if (typeof data?.orderCode === "string" && data.orderCode.startsWith(prefix)) {
          const parsedNum = Number.parseInt(data.orderCode.slice(prefix.length), 10);
          if (Number.isFinite(parsedNum) && parsedNum > seedMax) {
            seedMax = parsedNum;
          }
        }
      }
      if (existingSnap.size > seedMax) {
        seedMax = existingSnap.size;
      }
    } catch {
      // Ignore query failures during cold fallback
    }

    const nextSeq = await db.runTransaction(async (tx) => {
      const snap = await tx.get(counterRef);
      const data = snap.exists ? (snap.data() as { seq?: unknown } | undefined) : undefined;
      const currentSeq = typeof data?.seq === "number" && Number.isFinite(data.seq) ? data.seq : 0;
      const next = Math.max(currentSeq, seedMax) + 1;
      tx.set(
        counterRef,
        {
          tenantId: INFLUNEX_TENANT_ID,
          year,
          seq: next,
          updatedAt: new Date().toISOString(),
        },
        { merge: true }
      );
      return next;
    });

    return `INF-${year}-${String(nextSeq).padStart(6, "0")}`;
  } catch {
    return globalOrderEngine.generateOrderCode(year);
  }
}

export async function loadOrderFromFirestore(
  idOrCode: string
): Promise<OrderRecord | null> {
  try {
    const db = getInfluNexAdminServices().firestore;
    if (typeof db?.collection !== "function") return null;

    const ordersCol = db.collection("influnex_orders");
    let snap = await ordersCol.doc(idOrCode).get();

    if (!snap.exists && typeof ordersCol.where === "function") {
      const byCodeSnap = await ordersCol
        .where("orderCode", "==", idOrCode)
        .get();
      if (!byCodeSnap.empty && byCodeSnap.docs[0]) {
        snap = byCodeSnap.docs[0];
      }
    }

    if (!snap.exists) return null;
    const data = snap.data() as Partial<OrderRecord> | undefined;
    if (!data?.id || !data.advertiserId || !data.creatorId || !data.snapshot) {
      return null;
    }
    if (data.tenantId && data.tenantId !== INFLUNEX_TENANT_ID) {
      return null;
    }

    return {
      ...(data as OrderRecord),
      revisionsUsed: Number(data.revisionsUsed ?? 0),
      sponsorDisclosureTagVerified: Boolean(data.sponsorDisclosureTagVerified),
    };
  } catch {
    return null;
  }
}

/**
 * Resolves an order prioritizing Firestore (authoritative across Cloud Run instances)
 * and always refreshing the in-memory engine cache (`force = true`).
 * Falls back to local in-memory state when Firestore is unconfigured (unit tests).
 */
export async function resolveOrderWithSync(
  idOrCode: string
): Promise<OrderRecord | undefined> {
  const fromFirestore = await loadOrderFromFirestore(idOrCode);
  if (fromFirestore) {
    globalOrderEngine.hydrateOrder(fromFirestore, true);
    return fromFirestore;
  }

  const byId = globalOrderEngine.getOrder(idOrCode);
  if (byId) return byId;

  return globalOrderEngine
    .getAllOrders()
    .find((candidate) => candidate.orderCode === idOrCode);
}

export async function loadOrderEventsFromFirestore(
  orderId: string
): Promise<OrderEventRecord[]> {
  try {
    const db = getInfluNexAdminServices().firestore;
    if (typeof db?.collection !== "function") return [];

    const eventsCol = db.collection("influnex_orderEvents");
    if (typeof eventsCol.where !== "function") return [];

    const snap = await eventsCol.where("orderId", "==", orderId).get();
    const list: OrderEventRecord[] = [];
    for (const doc of snap.docs) {
      const data = doc.data() as Partial<OrderEventRecord> | undefined;
      if (!data?.orderId || !data.newStatus) continue;
      if (data.tenantId && data.tenantId !== INFLUNEX_TENANT_ID) continue;
      list.push(data as OrderEventRecord);
    }

    list.sort((a, b) => a.createdAt.localeCompare(b.createdAt));
    return list;
  } catch {
    return [];
  }
}

export async function resolveOrderEventsMerged(
  orderId: string
): Promise<OrderEventRecord[]> {
  const remote = await loadOrderEventsFromFirestore(orderId);
  const local = globalOrderEngine.getOrderEvents(orderId);

  if (remote.length === 0) return local;
  if (local.length === 0) return remote;

  const mergedMap = new Map<string, OrderEventRecord>();
  for (const evt of [...remote, ...local]) {
    const key = `${evt.orderId}|${evt.createdAt}|${evt.newStatus}|${evt.reason}`;
    if (!mergedMap.has(key)) {
      mergedMap.set(key, evt);
    }
  }
  return Array.from(mergedMap.values()).sort((a, b) =>
    a.createdAt.localeCompare(b.createdAt)
  );
}

export async function checkDuplicateBankRefInFirestore(
  bankRef: string,
  excludeOrderId?: string
): Promise<boolean> {
  const trimmed = bankRef.trim();
  if (!trimmed) return false;

  try {
    const db = getInfluNexAdminServices().firestore;
    if (typeof db?.collection !== "function") return false;
    const ordersCol = db.collection("influnex_orders");
    if (typeof ordersCol.where !== "function") return false;

    const candidates = Array.from(new Set([trimmed, trimmed.toUpperCase()]));
    for (const candidate of candidates) {
      const dupSnap = await ordersCol
        .where("bankTransactionRef", "==", candidate)
        .get();
      if (dupSnap.docs.some((d) => d.id !== excludeOrderId)) {
        return true;
      }
    }
    return false;
  } catch {
    return false;
  }
}

export async function persistOrderAndEffects(params: {
  order: OrderRecord;
  events?: OrderEventRecord[];
  ledgerEntries?: FinancialLedgerEntry[];
}): Promise<void> {
  try {
    const db = getInfluNexAdminServices().firestore;
    if (typeof db?.collection !== "function") return;

    const orderPayload = buildOrderFirestorePayload(params.order);
    await db
      .collection("influnex_orders")
      .doc(params.order.id)
      .set(orderPayload, { merge: true });

    if (params.events && params.events.length > 0) {
      const eventsCol = db.collection("influnex_orderEvents");
      for (const evt of params.events) {
        const ts = Date.parse(evt.createdAt) || Date.now();
        const evtDocId = sanitizeDocId(
          `${params.order.id}_${ts}_${evt.newStatus}_${evt.id}`
        );
        await eventsCol
          .doc(evtDocId)
          .set(stripUndefinedDeep({ ...evt, tenantId: INFLUNEX_TENANT_ID }), {
            merge: true,
          });
      }
    }

    if (params.ledgerEntries && params.ledgerEntries.length > 0) {
      const ledgerCol = db.collection("influnex_financialLedger");
      for (const entry of params.ledgerEntries) {
        const entryDocId = sanitizeDocId(entry.idempotencyKey || entry.id);
        await ledgerCol
          .doc(entryDocId)
          .set(stripUndefinedDeep({ ...entry, tenantId: INFLUNEX_TENANT_ID }), {
            merge: true,
          });
      }
    }

    invalidateLiveStoreCache("influnex_orders");
  } catch {
    // Non-fatal in unit tests / offline mode without Admin SDK ADC
  }
}

export async function syncOrderToFirestore(order: OrderRecord): Promise<void> {
  await persistOrderAndEffects({ order });
}
