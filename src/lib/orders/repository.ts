import { invalidateLiveStoreCache } from "@/lib/data/liveStore";
import { getInfluNexAdminServices } from "@/lib/firebase/admin";
import { INFLUNEX_TENANT_ID } from "@/lib/firebase/isolation";
import { isOwnedReceiptPath } from "@/lib/payments/receiptPath";
import {
  assertReceiptFileExists,
  ReceiptStorageError,
} from "@/lib/payments/receiptStorage";
import {
  OrderStateMachineEngine,
  type TransitionRequest,
} from "@/lib/orders/stateMachine";
import type {
  FinancialLedgerEntry,
  OrderEventRecord,
  OrderRecord,
  OrderStatus,
} from "@/lib/types/domain";

export const globalOrderEngine = new OrderStateMachineEngine();

/** Firestore refused or failed a write, so the order change was not saved. */
export class OrderPersistenceError extends Error {
  constructor(cause?: unknown) {
    super(
      "[ORDER_PERSISTENCE_FAILED] Sipariş kaydedilemedi. Lütfen birkaç dakika sonra tekrar deneyin."
    );
    this.name = "OrderPersistenceError";
    this.cause = cause;
  }
}

/** The stored order no longer matches what this request acted on. */
export class OrderConflictError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "OrderConflictError";
  }
}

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

export function stripUndefinedDeep<T>(value: T): T {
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

export function buildOrderFirestorePayload(order: OrderRecord): Record<string, unknown> {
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

export function sanitizeOrderDocId(raw: string): string {
  return raw.replace(/[^a-zA-Z0-9_-]/g, "_").slice(0, 120);
}

const sanitizeDocId = sanitizeOrderDocId;

export function buildBankRefLockId(bankRef: string): string {
  const clean = bankRef.trim().toUpperCase();
  return sanitizeDocId(`bankref_${clean}`);
}

export function claimBankRefPrecondition(
  db: ReturnType<typeof getInfluNexAdminServices>["firestore"],
  bankRef: string,
  ownerType: "ORDER" | "CAMPAIGN",
  ownerId: string
): OrderWritePrecondition {
  const clean = bankRef.trim().toUpperCase();
  const lockId = buildBankRefLockId(clean);
  const now = new Date().toISOString();
  return {
    ref: db.collection("influnex_bankRefs").doc(lockId),
    assert: (snap) => {
      if (!snap.exists) return;
      const d = (snap.data() || {}) as { active?: unknown; ownerId?: unknown };
      if (d.active === true && d.ownerId !== ownerId) {
        throw new OrderConflictError(
          `[DUPLICATE_BANK_TRANSFER_REF] Banka işlem referansı "${clean}" başka bir siparişte veya kampanyada kullanılmış.`
        );
      }
    },
    patch: () => ({
      id: lockId,
      tenantId: INFLUNEX_TENANT_ID,
      bankRef: clean,
      ownerType,
      ownerId,
      active: true,
      updatedAt: now,
    }),
  };
}

export function releaseBankRefPrecondition(
  db: ReturnType<typeof getInfluNexAdminServices>["firestore"],
  bankRef: string,
  ownerId: string
): OrderWritePrecondition {
  const clean = bankRef.trim().toUpperCase();
  const lockId = buildBankRefLockId(clean);
  const now = new Date().toISOString();
  return {
    ref: db.collection("influnex_bankRefs").doc(lockId),
    assert: () => {},
    patch: (snap) => {
      if (!snap.exists) return {};
      const d = (snap.data() || {}) as { ownerId?: unknown };
      if (d.ownerId && d.ownerId !== ownerId) return {};
      return {
        active: false,
        releasedAt: now,
        updatedAt: now,
      };
    },
  };
}

async function allocateSequentialCodeBatch(params: {
  counterDocId: string;
  collectionName: string;
  codeField: string;
  codePrefix: string;
  year: number;
  count: number;
  fallback: (indexOffset: number) => string;
}): Promise<string[]> {
  const safeCount = Math.max(1, Math.floor(params.count));
  let db: ReturnType<typeof getInfluNexAdminServices>["firestore"];
  try {
    db = getInfluNexAdminServices().firestore;
  } catch (error) {
    throw new OrderPersistenceError(error);
  }
  if (
    typeof db?.collection !== "function" ||
    typeof db?.runTransaction !== "function"
  ) {
    return Array.from({ length: safeCount }, (_, idx) => params.fallback(idx));
  }

  try {
    const counterRef = db
      .collection("influnex_counters")
      .doc(params.counterDocId);
    let seedMax = 0;
    const existingSnap = await db.collection(params.collectionName).get();
    const prefix = `${params.codePrefix}-${params.year}-`;
    for (const doc of existingSnap.docs) {
      const data = doc.data() as Record<string, unknown> | undefined;
      const codeVal = data?.[params.codeField];
      if (typeof codeVal === "string" && codeVal.startsWith(prefix)) {
        const parsedNum = Number.parseInt(codeVal.slice(prefix.length), 10);
        if (Number.isFinite(parsedNum) && parsedNum > seedMax) {
          seedMax = parsedNum;
        }
      }
    }

    const startSeq = await db.runTransaction(async (tx) => {
      const snap = await tx.get(counterRef);
      const data = snap.exists
        ? (snap.data() as { seq?: unknown } | undefined)
        : undefined;
      const currentSeq =
        typeof data?.seq === "number" && Number.isFinite(data.seq)
          ? data.seq
          : 0;
      const start = Math.max(currentSeq, seedMax) + 1;
      const end = start + safeCount - 1;
      tx.set(
        counterRef,
        {
          tenantId: INFLUNEX_TENANT_ID,
          year: params.year,
          seq: end,
          updatedAt: new Date().toISOString(),
        },
        { merge: true }
      );
      return start;
    });

    return Array.from({ length: safeCount }, (_, idx) =>
      `${prefix}${String(startSeq + idx).padStart(6, "0")}`
    );
  } catch (error) {
    throw new OrderPersistenceError(error);
  }
}

/**
 * Allocates `count` collision-free sequential order codes (`INF-YYYY-XXXXXX`)
 * in one Firestore counter transaction.
 */
export async function allocateNextOrderCodeBatch(
  count: number,
  year = new Date().getFullYear()
): Promise<string[]> {
  return allocateSequentialCodeBatch({
    counterDocId: `orders_${year}`,
    collectionName: "influnex_orders",
    codeField: "orderCode",
    codePrefix: "INF",
    year,
    count,
    fallback: () => globalOrderEngine.generateOrderCode(year),
  });
}

/**
 * Allocates a collision-free sequential order code (`INF-YYYY-XXXXXX`) across
 * Cloud Run instances via a Firestore counter transaction.
 */
export async function allocateNextOrderCode(
  year = new Date().getFullYear()
): Promise<string> {
  const [code] = await allocateNextOrderCodeBatch(1, year);
  return code!;
}

let inMemoryCampaignSeq = 0;

/**
 * Allocates a collision-free sequential campaign code (`CMP-YYYY-XXXXXX`) across
 * Cloud Run instances via a Firestore counter transaction.
 */
export async function allocateNextCampaignCode(
  year = new Date().getFullYear()
): Promise<string> {
  const [code] = await allocateSequentialCodeBatch({
    counterDocId: `campaigns_${year}`,
    collectionName: "influnex_campaigns",
    codeField: "campaignCode",
    codePrefix: "CMP",
    year,
    count: 1,
    fallback: () => {
      inMemoryCampaignSeq += 1;
      return `CMP-${year}-${String(inMemoryCampaignSeq).padStart(6, "0")}`;
    },
  });
  return code!;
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
  excludeOrderId?: string,
  excludeCampaignId?: string
): Promise<boolean> {
  const trimmed = bankRef.trim();
  if (!trimmed) return false;

  try {
    const db = getInfluNexAdminServices().firestore;
    if (typeof db?.collection !== "function") return false;
    const ordersCol = db.collection("influnex_orders");
    const campaignsCol = db.collection("influnex_campaigns");
    const candidates = Array.from(new Set([trimmed, trimmed.toUpperCase()]));

    if (typeof ordersCol.where === "function") {
      for (const candidate of candidates) {
        const dupSnap = await ordersCol
          .where("bankTransactionRef", "==", candidate)
          .get();
        const heldByAnotherOrder = dupSnap.docs.some((d) => {
          if (d.id === excludeOrderId) return false;
          // A cancelled order was never paid, so its reference is free again.
          return storedOrderStatus(d.data()) !== "CANCELLED";
        });
        if (heldByAnotherOrder) return true;
      }
    }

    if (typeof campaignsCol.where === "function") {
      for (const candidate of candidates) {
        const dupCmpSnap = await campaignsCol
          .where("fundingBankTransactionRef", "==", candidate)
          .get();
        const heldByAnotherCampaign = dupCmpSnap.docs.some((d) => {
          if (d.id === excludeCampaignId) return false;
          const status = String(
            (d.data() as { fundingStatus?: unknown } | undefined)
              ?.fundingStatus || ""
          );
          return status !== "CANCELLED";
        });
        if (heldByAnotherCampaign) return true;

        const dupRefundSnap = await campaignsCol
          .where("refundBankTransactionRef", "==", candidate)
          .get();
        if (dupRefundSnap.docs.some((d) => d.id !== excludeCampaignId)) {
          return true;
        }
      }
    }
    return false;
  } catch (error) {
    // "Could not check" must not be read as "not a duplicate".
    throw new OrderPersistenceError(error);
  }
}

/** Reads `status`, falling back to the `state` field of older hand-recorded entries. */
function storedOrderStatus(data: unknown): string {
  const doc = (data ?? {}) as { status?: unknown; state?: unknown };
  return String(doc.status || doc.state || "PAYMENT_PENDING");
}

/**
 * Updates an order document only if its status is still `expectedStatus`.
 * Used for the few writes that do not go through the state machine (hand-recorded
 * admin entries), so they obey the same "unchanged since read" rule.
 */
export async function patchOrderIfStatusUnchanged(
  docId: string,
  expectedStatus: string,
  patch: Record<string, unknown>,
  options?: {
    claimBankRef?: string;
    actorUid?: string;
    actorRole?: "ADVERTISER" | "CREATOR" | "ADMIN";
    eventReason?: string;
  }
): Promise<void> {
  try {
    const db = getInfluNexAdminServices().firestore;
    const orderRef = db.collection("influnex_orders").doc(docId);
    const cleanRef = options?.claimBankRef?.trim().toUpperCase() || "";
    const lockRef = cleanRef
      ? db.collection("influnex_bankRefs").doc(buildBankRefLockId(cleanRef))
      : null;
    const now = new Date().toISOString();

    if (typeof db.runTransaction === "function") {
      await db.runTransaction(async (tx) => {
        const fresh = await tx.get(orderRef);
        const freshData = (fresh.data() || {}) as Record<string, unknown>;
        if (!fresh.exists || storedOrderStatus(freshData) !== expectedStatus) {
          throw new OrderConflictError(
            "[ORDER_STATE_CONFLICT] Sipariş bu sırada başka bir işlemle güncellendi. Sayfayı yenileyip tekrar deneyin."
          );
        }
        if (lockRef && cleanRef) {
          const lockSnap = await tx.get(lockRef);
          const lockData = (lockSnap.data() || {}) as {
            active?: unknown;
            ownerId?: unknown;
          };
          if (lockSnap.exists && lockData.active === true && lockData.ownerId !== docId) {
            throw new OrderConflictError(
              `[DUPLICATE_BANK_TRANSFER_REF] Banka işlem referansı "${cleanRef}" başka bir siparişte veya kampanyada kullanılmış.`
            );
          }
          tx.set(
            lockRef,
            {
              id: buildBankRefLockId(cleanRef),
              tenantId: INFLUNEX_TENANT_ID,
              bankRef: cleanRef,
              ownerType: "ORDER",
              ownerId: docId,
              active: true,
              updatedAt: now,
            },
            { merge: true }
          );
        }
        tx.set(orderRef, patch, { merge: true });
        if (options?.eventReason) {
          const evtId = sanitizeDocId(`${docId}_${Date.now()}_patch`);
          tx.set(db.collection("influnex_orderEvents").doc(evtId), {
            id: evtId,
            tenantId: INFLUNEX_TENANT_ID,
            orderId: docId,
            orderCode: String(freshData.orderCode || docId),
            advertiserId: String(freshData.advertiserId || ""),
            creatorId: String(freshData.creatorId || ""),
            actorId: options.actorUid || "SYSTEM",
            actorRole: options.actorRole || "ADVERTISER",
            previousStatus: expectedStatus,
            newStatus: String(patch.status || expectedStatus),
            reason: options.eventReason,
            ...(cleanRef ? { bankReferenceId: cleanRef } : {}),
            createdAt: now,
          });
        }
      });
    } else {
      await orderRef.set(patch, { merge: true });
    }
  } catch (error) {
    if (error instanceof OrderConflictError) throw error;
    throw new OrderPersistenceError(error);
  }
  invalidateLiveStoreCache("influnex_orders");
}

/** Creates an order document and fails instead of replacing one that already exists. */
export async function createOrderDocIfAbsent(
  docId: string,
  data: Record<string, unknown>
): Promise<void> {
  try {
    const db = getInfluNexAdminServices().firestore;
    const orderRef = db.collection("influnex_orders").doc(docId);
    if (typeof db.runTransaction === "function") {
      await db.runTransaction(async (tx) => {
        const existing = await tx.get(orderRef);
        if (existing.exists) {
          throw new OrderConflictError(
            `[ORDER_CODE_CONFLICT] ${docId} kodlu bir sipariş zaten var. Lütfen tekrar deneyin.`
          );
        }
        tx.set(orderRef, data);
      });
    } else {
      await orderRef.set(data);
    }
  } catch (error) {
    if (error instanceof OrderConflictError) throw error;
    throw new OrderPersistenceError(error);
  }
  invalidateLiveStoreCache("influnex_orders");
}

type AdminDocRef = ReturnType<
  ReturnType<
    ReturnType<typeof getInfluNexAdminServices>["firestore"]["collection"]
  >["doc"]
>;

/**
 * Another document that must be in a given state for the order write to happen,
 * optionally updated in the same transaction (e.g. the proposal being accepted).
 */
export interface OrderWritePrecondition {
  ref: AdminDocRef;
  /** Throws OrderConflictError when the stored document does not allow the write. */
  assert: (snapshot: { exists: boolean; data: () => unknown }) => void;
  patch?:
    | Record<string, unknown>
    | ((snapshot: { exists: boolean; data: () => unknown }) => Record<string, unknown>);
}

/**
 * Saves an order with its new events and ledger entries as one unit.
 *
 * `expectedPreviousStatus` makes the write conditional on the stored status:
 * `null` means the order must not exist yet, a status means it must still be in
 * that status. Two instances acting on the same order therefore cannot both win,
 * and a ledger entry whose idempotency key is already stored is never rewritten.
 *
 * Throws OrderConflictError when the condition fails and OrderPersistenceError
 * when Firestore fails. It only returns silently when no Firestore client exists
 * at all (unit tests).
 */
export async function persistOrderAndEffects(params: {
  order: OrderRecord;
  events?: OrderEventRecord[];
  ledgerEntries?: FinancialLedgerEntry[];
  expectedPreviousStatus?: OrderStatus | null;
  preconditions?: OrderWritePrecondition[];
}): Promise<void> {
  let db: ReturnType<typeof getInfluNexAdminServices>["firestore"];
  try {
    db = getInfluNexAdminServices().firestore;
  } catch (error) {
    throw new OrderPersistenceError(error);
  }
  if (typeof db?.collection !== "function") return;

  const orderRef = db.collection("influnex_orders").doc(params.order.id);
  const orderPayload = buildOrderFirestorePayload(params.order);

  const eventsCol = db.collection("influnex_orderEvents");
  const eventWrites = (params.events ?? []).map((evt, index) => {
    const ts = Date.parse(evt.createdAt) || Date.now();
    const docId = sanitizeDocId(
      `${params.order.id}_${ts}_${index}_${evt.newStatus}`
    );
    return {
      ref: eventsCol.doc(docId),
      data: stripUndefinedDeep({
        ...evt,
        id: docId,
        tenantId: INFLUNEX_TENANT_ID,
      }),
    };
  });

  const ledgerCol = db.collection("influnex_financialLedger");
  const ledgerWrites = (params.ledgerEntries ?? []).map((entry) => ({
    ref: ledgerCol.doc(sanitizeDocId(entry.idempotencyKey || entry.id)),
    key: entry.idempotencyKey || entry.id,
    data: stripUndefinedDeep({ ...entry, tenantId: INFLUNEX_TENANT_ID }),
  }));
  const preconditions = params.preconditions ?? [];

  try {
    if (typeof db.runTransaction === "function") {
      await db.runTransaction(async (tx) => {
        // Firestore transactions require every read before the first write.
        if (params.expectedPreviousStatus !== undefined) {
          const currentSnap = await tx.get(orderRef);
          const storedStatus = currentSnap.exists
            ? (currentSnap.data() as { status?: unknown } | undefined)?.status
            : null;
          if (storedStatus !== params.expectedPreviousStatus) {
            throw new OrderConflictError(
              `[ORDER_STATE_CONFLICT] Sipariş bu sırada başka bir işlemle güncellendi (${String(storedStatus)}). Sayfayı yenileyip tekrar deneyin.`
            );
          }
        }
        for (const write of ledgerWrites) {
          const existing = await tx.get(write.ref);
          if (existing.exists) {
            throw new OrderConflictError(
              `[DUPLICATE_FINANCIAL_OPERATION] idempotencyKey="${write.key}" daha önce işlenmiş.`
            );
          }
        }
        const preSnaps = await Promise.all(
          preconditions.map((precondition) => tx.get(precondition.ref))
        );
        preconditions.forEach((precondition, idx) => {
          precondition.assert(preSnaps[idx]!);
        });
        tx.set(orderRef, orderPayload, { merge: true });
        for (const write of eventWrites) tx.set(write.ref, write.data);
        for (const write of ledgerWrites) tx.set(write.ref, write.data);
        preconditions.forEach((precondition, idx) => {
          if (precondition.patch) {
            const patchData =
              typeof precondition.patch === "function"
                ? precondition.patch(preSnaps[idx]!)
                : precondition.patch;
            tx.set(precondition.ref, stripUndefinedDeep(patchData), {
              merge: true,
            });
          }
        });
      });
    } else {
      const preSnaps = await Promise.all(
        preconditions.map((precondition) => precondition.ref.get())
      );
      preconditions.forEach((precondition, idx) => {
        precondition.assert(preSnaps[idx]!);
      });
      await orderRef.set(orderPayload, { merge: true });
      for (let idx = 0; idx < preconditions.length; idx += 1) {
        const precondition = preconditions[idx]!;
        if (precondition.patch) {
          const patchData =
            typeof precondition.patch === "function"
              ? precondition.patch(preSnaps[idx]!)
              : precondition.patch;
          await precondition.ref.set(stripUndefinedDeep(patchData), {
            merge: true,
          });
        }
      }
      for (const write of eventWrites) await write.ref.set(write.data);
      for (const write of ledgerWrites) await write.ref.set(write.data);
    }
  } catch (error) {
    if (error instanceof OrderConflictError) throw error;
    throw new OrderPersistenceError(error);
  }

  invalidateLiveStoreCache("influnex_orders");
}

/**
 * Runs one state transition against the stored order and saves the result.
 *
 * The transition runs on a throwaway engine, so a failed save leaves no trace in
 * the shared in-memory engine and the same request can simply be retried. The
 * shared engine is refreshed only after Firestore accepted the write.
 */
export async function applyOrderTransition(
  order: OrderRecord,
  request: Omit<TransitionRequest, "orderId">
): Promise<{ order: OrderRecord; events: OrderEventRecord[] }> {
  const refToClaim =
    request.targetStatus === "PAYMENT_REVIEW"
      ? request.bankTransactionRef
      : request.targetStatus === "PAID"
        ? (request.bankTransactionRef ?? order.bankTransactionRef)
        : undefined;
  if (refToClaim && (await checkDuplicateBankRefInFirestore(refToClaim, order.id))) {
    throw new OrderConflictError(
      `[DUPLICATE_BANK_TRANSFER_REF] Banka işlem referansı "${refToClaim.trim().toUpperCase()}" başka bir siparişte kullanılmış.`
    );
  }

  if (request.targetStatus === "PAYMENT_REVIEW") {
    const receiptPath = (request.receiptFilePath || "").trim();
    if (!isOwnedReceiptPath(receiptPath, order.advertiserId, order.id)) {
      throw new Error(
        "[RECEIPT_REQUIRED] Ödeme bildirimi için bu siparişe ait dekont dosyası yüklenmelidir."
      );
    }
    try {
      await assertReceiptFileExists(receiptPath);
    } catch (error) {
      if (error instanceof ReceiptStorageError) {
        throw new OrderPersistenceError(error);
      }
      throw error;
    }
  }

  if (request.targetStatus === "PAYOUT_COMPLETED") {
    const privateSnap = await getInfluNexAdminServices()
      .firestore.collection("influnex_privateCreatorProfiles")
      .doc(order.creatorId)
      .get();
    const iban = String(
      (privateSnap.data() as { iban?: unknown } | undefined)?.iban || ""
    ).trim();
    if (!iban) {
      throw new Error(
        "[CREATOR_PAYOUT_IBAN_REQUIRED] Yayıncı hakediş IBAN'ını kaydetmeden ödeme tamamlanamaz."
      );
    }
  }

  const engine = new OrderStateMachineEngine();
  engine.hydrateOrder({ ...order });
  const updated = engine.transition({ ...request, orderId: order.id });
  const events = engine.getOrderEvents(order.id);
  const ledgerEntries = [...engine.ledger.getEntriesForOrder(order.id)];
  const preconditions: OrderWritePrecondition[] = [];

  try {
    const db = getInfluNexAdminServices().firestore;
    if (typeof db?.collection === "function") {
      if (refToClaim && refToClaim.trim().length >= 4) {
        preconditions.push(
          claimBankRefPrecondition(db, refToClaim, "ORDER", order.id)
        );
      }
      if (
        (request.targetStatus === "PAYMENT_PENDING" ||
          request.targetStatus === "CANCELLED") &&
        order.bankTransactionRef &&
        order.bankTransactionRef.trim().length >= 4
      ) {
        preconditions.push(
          releaseBankRefPrecondition(db, order.bankTransactionRef, order.id)
        );
      }
    }
  } catch {
    // Pure unit test fallback without Firestore
  }

  // Releasing an allocated prepaid sub-order returns funds to the parent campaign.
  if (
    request.targetStatus === "REFUNDED" &&
    order.fundingSource === "CAMPAIGN_PREPAID_BUDGET" &&
    order.campaignId
  ) {
    try {
      const db = getInfluNexAdminServices().firestore;
      if (typeof db?.collection === "function") {
        const campaignRef = db
          .collection("influnex_campaigns")
          .doc(order.campaignId);
        const gross = order.snapshot.grossAmountMinorUnits;
        const now = new Date().toISOString();
        preconditions.push({
          ref: campaignRef,
          assert: (snap) => {
            if (!snap.exists) return;
            const cmp = snap.data() as { fundingModel?: unknown };
            if (cmp?.fundingModel !== "PREPAID") return;
          },
          patch: (snap) => {
            if (!snap.exists) return {};
            const cmp = snap.data() as {
              fundingModel?: unknown;
              fundingStatus?: unknown;
              allocatedAmountMinorUnits?: unknown;
              remainingAmountMinorUnits?: unknown;
            };
            if (cmp.fundingModel !== "PREPAID") return {};
            const curAllocated = Number(cmp.allocatedAmountMinorUnits ?? 0);
            const curRemaining = Number(cmp.remainingAmountMinorUnits ?? 0);
            const nextAllocated = Math.max(0, curAllocated - gross);
            const nextRemaining = curRemaining + gross;
            const isClosed =
              cmp.fundingStatus === "CLOSED_REFUND_PENDING" ||
              cmp.fundingStatus === "CLOSED_SETTLED";
            return {
              allocatedAmountMinorUnits: nextAllocated,
              remainingAmountMinorUnits: nextRemaining,
              ...(isClosed
                ? { fundingStatus: "CLOSED_REFUND_PENDING", status: "CLOSED" }
                : { status: "OPEN" }),
              updatedAt: now,
            };
          },
        });
        ledgerEntries.push({
          id: sanitizeDocId(`cmp_alloc_release_${order.id}`),
          tenantId: INFLUNEX_TENANT_ID,
          orderId: order.id,
          orderCode: order.orderCode,
          campaignId: order.campaignId,
          campaignCode: order.fundedFromCampaignCode || order.campaignId,
          entryType: "CAMPAIGN_ALLOCATION_RELEASED",
          amountMinorUnits: gross,
          currency: order.snapshot.currency,
          direction: "CREDIT",
          bankReferenceId: request.bankTransactionRef,
          idempotencyKey: `cmp_alloc_release_${order.id}`,
          notes: `İptal edilen alt sipariş bütçesi kampanya havuzuna döndü (${order.orderCode})`,
          createdBy: request.actorId,
          createdAt: now,
        });
      }
    } catch {
      // No Firestore configured (pure unit tests)
    }
  }

  await persistOrderAndEffects({
    order: updated,
    events,
    ledgerEntries,
    expectedPreviousStatus: order.status,
    preconditions,
  });

  if (preconditions.length > 0) {
    invalidateLiveStoreCache("influnex_campaigns");
  }
  globalOrderEngine.hydrateOrder(updated, true);
  return { order: updated, events };
}
