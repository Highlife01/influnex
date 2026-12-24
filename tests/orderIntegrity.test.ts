import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("@/lib/firebase/admin", async () => {
  const { fakeAuth, fakeFirestore, fakeStorageBucket } = await import(
    "./helpers/fakeAdmin"
  );
  return {
    FirebaseAdminConfigurationError: class FirebaseAdminConfigurationError extends Error {},
    getInfluNexAdminServices: () => ({ auth: fakeAuth, firestore: fakeFirestore }),
    getInfluNexAdminStorageBucket: () => fakeStorageBucket,
  };
});

import { POST as adminWorkspace } from "@/app/api/v1/admin/workspace/route";
import { POST as createOrder } from "@/app/api/v1/orders/route";
import { POST as orderUserAction } from "@/app/api/v1/orders/user-action/route";
import { invalidateLiveStoreCache } from "@/lib/data/liveStore";
import {
  applyOrderTransition,
  globalOrderEngine,
  OrderConflictError,
  persistOrderAndEffects,
} from "@/lib/orders/repository";
import { OrderStateMachineEngine } from "@/lib/orders/stateMachine";
import { resetApiRateLimitBuckets } from "@/lib/security/apiGuard";
import type { OrderRecord } from "@/lib/types/domain";
import {
  failWritesTo,
  jsonRequest,
  listDocs,
  readDoc,
  resetFakeAdmin,
  seedDoc,
  seedReceiptFile,
  signInAs,
} from "./helpers/fakeAdmin";

const YEAR = new Date().getFullYear();

function seedCreatorWithPackage(creatorId = "creator_1", serviceId = "srv_live_1") {
  seedDoc("influnex_publicCreatorProfiles", creatorId, {
    id: creatorId,
    tenantId: "influnex",
    username: "gercek-yayinci",
    displayName: "Gerçek Yayıncı",
    citySlug: "adana",
    cityNameTr: "Adana",
    categorySlugs: ["moda"],
    status: "APPROVED",
  });
  seedDoc("influnex_services", serviceId, {
    id: serviceId,
    tenantId: "influnex",
    creatorId,
    creatorUsername: "gercek-yayinci",
    titleTr: "Reels Tanıtımı",
    platform: "INSTAGRAM",
    priceMinorUnits: 250_000,
    deliveryDays: 3,
    revisionCount: 1,
    isActive: true,
  });
}

async function placeDirectOrder(serviceId = "srv_live_1", advertiserId = "adv_1") {
  signInAs(advertiserId, "ADVERTISER");
  return createOrder(
    jsonRequest("/api/v1/orders", {
      sourceType: "DIRECT_SERVICE",
      advertiserBrandName: "Örnek Marka",
      serviceId,
      acceptedTermsVersion: "v1.1",
    })
  );
}

async function placedOrder(): Promise<OrderRecord> {
  seedCreatorWithPackage();
  const res = await placeDirectOrder();
  expect(res.status).toBe(201);
  return (await res.json()) as OrderRecord;
}

function userAction(body: Record<string, unknown>) {
  return orderUserAction(jsonRequest("/api/v1/orders/user-action", body));
}

function receiptPathFor(order: OrderRecord): string {
  const path = `influnex/private/receipts/${order.advertiserId}/${order.id}/dekont.pdf`;
  seedReceiptFile(path);
  return path;
}

function adminAction(body: Record<string, unknown>) {
  signInAs("admin_1", "ADMIN");
  return adminWorkspace(jsonRequest("/api/v1/admin/workspace", body));
}

const manualOrder = (overrides: Record<string, unknown> = {}) => ({
  brandName: "Elden Marka",
  creatorName: "Elden Yayıncı",
  serviceTitle: "Reels",
  grossTl: 3500,
  bankTransactionRef: "fast-elden-1",
  state: "PAYMENT_REVIEW",
  adDisclosureVerified: false,
  createdAt: "08.12.2026 22:10",
  ...overrides,
});

describe("Order integrity", () => {
  beforeEach(() => {
    resetFakeAdmin();
    resetApiRateLimitBuckets();
    invalidateLiveStoreCache();
  });

  describe("creating an order", () => {
    it("stores a direct package order and numbers it from the shared counter", async () => {
      seedCreatorWithPackage();

      const first = (await (await placeDirectOrder()).json()) as OrderRecord;
      const second = (await (await placeDirectOrder()).json()) as OrderRecord;

      expect(first.orderCode).toBe(`INF-${YEAR}-000001`);
      expect(second.orderCode).toBe(`INF-${YEAR}-000002`);
      expect(readDoc("influnex_orders", first.id)).toMatchObject({
        status: "PAYMENT_PENDING",
        advertiserId: "adv_1",
        creatorId: "creator_1",
      });
      expect(
        listDocs("influnex_orderEvents").filter((e) => e.orderId === first.id)
      ).toHaveLength(1);
      expect(
        listDocs("influnex_adminAuditLogs").some((a) => a.action === "CREATE_ORDER")
      ).toBe(true);
    });

    it("answers 503 and keeps nothing when Firestore rejects the write", async () => {
      seedCreatorWithPackage();
      failWritesTo("influnex_orders");

      const res = await placeDirectOrder("srv_live_1", "adv_write_failure");

      expect(res.status).toBe(503);
      expect(listDocs("influnex_orders")).toHaveLength(0);
      expect(
        globalOrderEngine
          .getAllOrders()
          .some((o) => o.advertiserId === "adv_write_failure")
      ).toBe(false);
    });

    it("refuses a package from the bundled sample catalogue or without a real creator profile", async () => {
      const sample = await placeDirectOrder("srv_guldkoc_reels");
      expect(sample.status).toBe(404);

      seedCreatorWithPackage("creator_orphan", "srv_orphan");
      seedDoc("influnex_publicCreatorProfiles", "creator_orphan", {
        id: "creator_orphan",
        tenantId: "influnex",
        username: "askida",
        status: "SUSPENDED",
      });
      const suspended = await placeDirectOrder("srv_orphan");
      expect(suspended.status).toBe(404);
      expect(listDocs("influnex_orders")).toHaveLength(0);
    });

    it("turns a proposal into exactly one order", async () => {
      seedDoc("influnex_campaigns", "cmp_1", {
        id: "cmp_1",
        tenantId: "influnex",
        advertiserId: "adv_1",
        title: "Kış Kampanyası",
        brandName: "Örnek Marka",
        budgetMinorUnits: 500_000,
        status: "OPEN",
      });
      const proposal = {
        tenantId: "influnex",
        campaignId: "cmp_1",
        advertiserId: "adv_1",
        creatorId: "creator_1",
        creatorUsername: "gercek-yayinci",
        priceMinorUnits: 300_000,
        deliveryDays: 5,
        status: "PENDING",
      };
      seedDoc("influnex_proposals", "prp_1", proposal);
      const accept = () => {
        signInAs("adv_1", "ADVERTISER");
        return createOrder(
          jsonRequest("/api/v1/orders", {
            sourceType: "CAMPAIGN_PROPOSAL",
            advertiserBrandName: "Örnek Marka",
            proposalId: "prp_1",
            acceptedTermsVersion: "v1.1",
          })
        );
      };

      expect((await accept()).status).toBe(201);
      expect((await accept()).status).toBe(409);
      expect(listDocs("influnex_orders")).toHaveLength(1);
      expect(readDoc("influnex_proposals", "prp_1")?.status).toBe("ACCEPTED");

      // A proposal whose order could not be saved becomes acceptable again.
      seedDoc("influnex_proposals", "prp_2", proposal);
      failWritesTo("influnex_orders");
      signInAs("adv_1", "ADVERTISER");
      const failed = await createOrder(
        jsonRequest("/api/v1/orders", {
          sourceType: "CAMPAIGN_PROPOSAL",
          advertiserBrandName: "Örnek Marka",
          proposalId: "prp_2",
          acceptedTermsVersion: "v1.1",
        })
      );
      expect(failed.status).toBe(503);
      expect(readDoc("influnex_proposals", "prp_2")?.status).toBe("PENDING");
    });
  });

  describe("advertiser and creator actions", () => {
    it("does not let a creator complete an order that has not been paid", async () => {
      const order = await placedOrder();

      signInAs("creator_1", "CREATOR");
      const res = await userAction({
        action: "SUBMIT_CREATOR_DELIVERY",
        orderCode: order.id,
        publishUrl: "https://www.instagram.com/reel/ABC/",
        sponsorDisclosureConfirmed: true,
      });

      expect(res.status).toBe(409);
      expect(readDoc("influnex_orders", order.id)?.status).toBe("PAYMENT_PENDING");
      expect(listDocs("influnex_financialLedger")).toHaveLength(0);
    });

    it("records a declared bank reference once and never rewinds a later stage", async () => {
      const order = await placedOrder();

      signInAs("adv_1", "ADVERTISER");
      const declared = await userAction({
        action: "SUBMIT_BANK_REF",
        orderCode: order.orderCode,
        bankTransactionRef: "fast-123",
        receiptFilePath: receiptPathFor(order),
      });
      expect(declared.status).toBe(200);
      expect(readDoc("influnex_orders", order.id)).toMatchObject({
        status: "PAYMENT_REVIEW",
        bankTransactionRef: "FAST-123",
      });
      expect(
        listDocs("influnex_orderEvents").some(
          (e) => e.orderId === order.id && e.newStatus === "PAYMENT_REVIEW"
        )
      ).toBe(true);

      signInAs("adv_1", "ADVERTISER");
      const repeated = await userAction({
        action: "SUBMIT_BANK_REF",
        orderCode: order.id,
        bankTransactionRef: "FAST-456",
        receiptFilePath: receiptPathFor(order),
      });
      expect(repeated.status).toBe(409);

      const second = (await (await placeDirectOrder()).json()) as OrderRecord;
      signInAs("adv_1", "ADVERTISER");
      const reused = await userAction({
        action: "SUBMIT_BANK_REF",
        orderCode: second.id,
        bankTransactionRef: "FAST-123",
        receiptFilePath: receiptPathFor(second),
      });
      expect(reused.status).toBe(409);

      seedDoc("influnex_orders", second.id, {
        ...readDoc("influnex_orders", second.id),
        status: "PAYOUT_COMPLETED",
        state: "PAYOUT_COMPLETED",
      });
      signInAs("adv_1", "ADVERTISER");
      const rewind = await userAction({
        action: "SUBMIT_BANK_REF",
        orderCode: second.id,
        bankTransactionRef: "FAST-789",
        receiptFilePath: receiptPathFor(second),
      });
      expect(rewind.status).toBe(409);
      expect(readDoc("influnex_orders", second.id)?.status).toBe("PAYOUT_COMPLETED");
    });

    it("treats the creator's live link as publication, leaving completion to the brand", async () => {
      const order = await placedOrder();
      seedDoc("influnex_orders", order.id, {
        ...readDoc("influnex_orders", order.id),
        status: "CONTENT_APPROVED",
      });

      signInAs("creator_1", "CREATOR");
      const res = await userAction({
        action: "SUBMIT_CREATOR_DELIVERY",
        orderCode: order.id,
        publishUrl: "https://www.instagram.com/reel/ABC/",
        sponsorDisclosureConfirmed: true,
      });

      expect(res.status).toBe(200);
      expect(readDoc("influnex_orders", order.id)).toMatchObject({
        status: "PUBLISHED",
        publishedPostUrl: "https://www.instagram.com/reel/ABC/",
      });
      expect(listDocs("influnex_financialLedger")).toHaveLength(0);
    });
  });

  describe("saving a transition", () => {
    it("rejects a transition computed from a stale copy of the order", async () => {
      const staleCopy = await placedOrder();
      seedDoc("influnex_orders", staleCopy.id, {
        ...readDoc("influnex_orders", staleCopy.id),
        status: "CANCELLED",
      });

      await expect(
        applyOrderTransition(staleCopy, {
          actorId: "adv_1",
          actorRole: "ADVERTISER",
          targetStatus: "PAYMENT_REVIEW",
          reason: "Dekont bildirildi",
          bankTransactionRef: "REF-STALE",
          receiptFilePath: receiptPathFor(staleCopy),
        })
      ).rejects.toBeInstanceOf(OrderConflictError);
      expect(readDoc("influnex_orders", staleCopy.id)?.status).toBe("CANCELLED");
    });

    it("never writes the same ledger entry twice", async () => {
      const order = await placedOrder();
      const ledgerEntries = [
        {
          id: "led_1",
          tenantId: "influnex" as const,
          orderId: order.id,
          orderCode: order.orderCode,
          entryType: "PAYMENT_COLLECTED" as const,
          amountMinorUnits: 250_000,
          currency: "TRY" as const,
          direction: "CREDIT" as const,
          idempotencyKey: `pay_collect_${order.id}_FAST-1`,
          notes: "Tahsilat",
          createdBy: "admin_1",
          createdAt: new Date().toISOString(),
        },
      ];

      await persistOrderAndEffects({ order, ledgerEntries });
      await expect(
        persistOrderAndEffects({ order, ledgerEntries })
      ).rejects.toThrow(/DUPLICATE_FINANCIAL_OPERATION/);
      expect(listDocs("influnex_financialLedger")).toHaveLength(1);
    });
  });

  describe("state machine", () => {
    const newOrder = (engine: OrderStateMachineEngine) =>
      engine.createOrder({
        sourceType: "DIRECT_SERVICE",
        advertiserId: "adv_1",
        advertiserBrandName: "Marka",
        creatorId: "creator_1",
        creatorUsername: "gercek-yayinci",
        serviceId: "srv_1",
        serviceTitle: "Reels",
        platform: "INSTAGRAM",
        grossAmountMinorUnits: 250_000,
        deliveryDays: 3,
        maxRevisions: 1,
        usageRights: "30 gün",
        paidAdsReuseAllowed: false,
        acceptedTermsVersion: "v1.1",
      });

    it("accepts a declared bank reference as payment evidence and approves against it", () => {
      const engine = new OrderStateMachineEngine();
      const order = newOrder(engine);
      expect(order.orderCode).toBe(`INF-${YEAR}-000001`);

      engine.transition({
        orderId: order.id,
        actorId: "adv_1",
        actorRole: "ADVERTISER",
        targetStatus: "PAYMENT_REVIEW",
        reason: "Referans bildirildi",
        bankTransactionRef: "eft-1",
        receiptFilePath: `influnex/private/receipts/adv_1/${order.id}/dekont.pdf`,
      });
      engine.transition({
        orderId: order.id,
        actorId: "admin_1",
        actorRole: "ADMIN",
        targetStatus: "PAID",
        reason: "Banka hesabında görüldü",
      });

      expect(engine.getOrder(order.id)).toMatchObject({
        status: "PAID",
        bankTransactionRef: "EFT-1",
      });
      expect(engine.ledger.getEntriesForOrder(order.id)[0]?.bankReferenceId).toBe(
        "EFT-1"
      );
    });

    it("leaves the order untouched when a guard rejects the step", () => {
      const engine = new OrderStateMachineEngine();
      const order = newOrder(engine);
      engine.hydrateOrder({ ...order, status: "PAYOUT_PENDING" }, true);

      expect(() =>
        engine.transition({
          orderId: order.id,
          actorId: "admin_1",
          actorRole: "ADMIN",
          targetStatus: "PAYOUT_COMPLETED",
          reason: "Hakediş ödendi",
        })
      ).toThrow(/PAYOUT_REF_REQUIRED/);
      expect(engine.getOrder(order.id)?.status).toBe("PAYOUT_PENDING");
    });
  });

  describe("admin order actions", () => {
    it("numbers a hand-recorded order on the server and only lets it start unpaid", async () => {
      const created = await adminAction({
        action: "UPSERT_ORDER",
        order: manualOrder(),
      });
      expect(created.status).toBe(200);
      const { orderCode } = (await created.json()) as { orderCode: string };
      expect(orderCode).toBe(`INF-${YEAR}-000001`);
      expect(readDoc("influnex_orders", orderCode)).toMatchObject({
        sourceType: "ADMIN_MANUAL",
        status: "PAYMENT_REVIEW",
        bankTransactionRef: "FAST-ELDEN-1",
      });

      const bornPaid = await adminAction({
        action: "UPSERT_ORDER",
        order: manualOrder({ state: "PAID", bankTransactionRef: "fast-elden-2" }),
      });
      expect(bornPaid.status).toBe(409);
    });

    it("starts above codes issued before the counter was kept in step, and never replaces a record", async () => {
      seedDoc("influnex_counters", `orders_${YEAR}`, { seq: 2 });
      seedDoc("influnex_orders", `INF-${YEAR}-000007`, {
        id: `INF-${YEAR}-000007`,
        orderCode: `INF-${YEAR}-000007`,
        tenantId: "influnex",
        brandName: "Eski Kayıt",
        status: "PAYOUT_COMPLETED",
        grossTl: 9000,
      });

      const created = await adminAction({
        action: "UPSERT_ORDER",
        order: manualOrder(),
      });

      const { orderCode } = (await created.json()) as { orderCode: string };
      expect(orderCode).toBe(`INF-${YEAR}-000008`);
      expect(readDoc("influnex_orders", `INF-${YEAR}-000007`)).toMatchObject({
        brandName: "Eski Kayıt",
        status: "PAYOUT_COMPLETED",
      });
    });

    it("frees the bank reference of a cancelled entry so it can be re-entered correctly", async () => {
      const mistyped = await adminAction({
        action: "UPSERT_ORDER",
        order: manualOrder({ grossTl: 35 }),
      });
      const { orderCode } = (await mistyped.json()) as { orderCode: string };

      const stillHeld = await adminAction({
        action: "UPSERT_ORDER",
        order: manualOrder(),
      });
      expect(stillHeld.status).toBe(409);

      await adminAction({ action: "DELETE_ORDER", orderCode });
      const corrected = await adminAction({
        action: "UPSERT_ORDER",
        order: manualOrder(),
      });
      expect(corrected.status).toBe(200);
    });

    it("advances a hand-recorded order one step at a time", async () => {
      const created = await adminAction({
        action: "UPSERT_ORDER",
        order: manualOrder(),
      });
      const { orderCode } = (await created.json()) as { orderCode: string };

      const skipped = await adminAction({
        action: "UPSERT_ORDER",
        order: manualOrder({ orderCode, state: "PAYOUT_COMPLETED" }),
      });
      expect(skipped.status).toBe(409);

      const approved = await adminAction({
        action: "UPSERT_ORDER",
        order: manualOrder({ orderCode, state: "PAID", grossTl: 1 }),
      });
      expect(approved.status).toBe(200);
      expect(readDoc("influnex_orders", orderCode)).toMatchObject({
        status: "PAID",
        grossTl: 3500,
      });
    });

    it("does not let the bookkeeping action overwrite a workflow order", async () => {
      const order = await placedOrder();

      const res = await adminAction({
        action: "UPSERT_ORDER",
        order: manualOrder({ orderCode: order.orderCode, state: "COMPLETED" }),
      });

      expect(res.status).toBe(409);
      expect(readDoc("influnex_orders", order.id)).toMatchObject({
        status: "PAYMENT_PENDING",
        advertiserId: "adv_1",
      });
      expect(readDoc("influnex_orders", order.orderCode)).toBeUndefined();
    });

    it("cancels an unpaid order instead of erasing it and refuses to remove a paid one", async () => {
      const order = await placedOrder();
      const cancelled = await adminAction({
        action: "DELETE_ORDER",
        orderCode: order.id,
      });
      expect(cancelled.status).toBe(200);
      expect(readDoc("influnex_orders", order.id)?.status).toBe("CANCELLED");

      const paid = (await (await placeDirectOrder()).json()) as OrderRecord;
      seedDoc("influnex_orders", paid.id, {
        ...readDoc("influnex_orders", paid.id),
        status: "PAID",
      });
      const refused = await adminAction({
        action: "DELETE_ORDER",
        orderCode: paid.orderCode,
      });
      expect(refused.status).toBe(409);
      expect(readDoc("influnex_orders", paid.id)?.status).toBe("PAID");
    });
  });
});
