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

import {
  GET as getReceipt,
  POST as uploadReceipt,
} from "@/app/api/v1/payments/receipts/route";
import { POST as createOrder } from "@/app/api/v1/orders/route";
import { POST as orderUserAction } from "@/app/api/v1/orders/user-action/route";
import { POST as transitionOrder } from "@/app/api/v1/orders/[id]/route";
import { invalidateLiveStoreCache } from "@/lib/data/liveStore";
import { resetApiRateLimitBuckets } from "@/lib/security/apiGuard";
import type { OrderRecord } from "@/lib/types/domain";
import {
  jsonRequest,
  readDoc,
  resetFakeAdmin,
  seedDoc,
  signInAs,
} from "./helpers/fakeAdmin";

function seedCreatorWithPackage() {
  seedDoc("influnex_publicCreatorProfiles", "creator_1", {
    id: "creator_1",
    tenantId: "influnex",
    username: "gercek-yayinci",
    displayName: "Gerçek Yayıncı",
    citySlug: "adana",
    cityNameTr: "Adana",
    categorySlugs: ["moda"],
    status: "APPROVED",
  });
  seedDoc("influnex_services", "srv_live_1", {
    id: "srv_live_1",
    tenantId: "influnex",
    creatorId: "creator_1",
    creatorUsername: "gercek-yayinci",
    titleTr: "Reels Tanıtımı",
    platform: "INSTAGRAM",
    priceMinorUnits: 250_000,
    deliveryDays: 3,
    revisionCount: 1,
    isActive: true,
  });
}

async function placedOrder(): Promise<OrderRecord> {
  seedCreatorWithPackage();
  signInAs("adv_1", "ADVERTISER");
  const res = await createOrder(
    jsonRequest("/api/v1/orders", {
      sourceType: "DIRECT_SERVICE",
      advertiserBrandName: "Örnek Marka",
      serviceId: "srv_live_1",
      acceptedTermsVersion: "v1.1",
    })
  );
  expect(res.status).toBe(201);
  return (await res.json()) as OrderRecord;
}

function pdfFile(): File {
  return new File([Buffer.from("%PDF-1.4 test-receipt")], "dekont.pdf", {
    type: "application/pdf",
  });
}

function uploadRequest(orderId: string, file = pdfFile()): Request {
  const form = new FormData();
  form.set("file", file);
  form.set("orderId", orderId);
  return new Request("https://www.influnex.com.tr/api/v1/payments/receipts", {
    method: "POST",
    headers: {
      origin: "https://www.influnex.com.tr",
      authorization: "Bearer test-token",
    },
    body: form,
  });
}

describe("payment receipts", () => {
  beforeEach(() => {
    resetFakeAdmin();
    resetApiRateLimitBuckets();
    invalidateLiveStoreCache();
  });

  it("stores a private receipt and requires it together with the bank reference", async () => {
    const order = await placedOrder();

    signInAs("adv_1", "ADVERTISER");
    const uploaded = await uploadReceipt(uploadRequest(order.id));
    expect(uploaded.status).toBe(201);
    const { receiptFilePath } = (await uploaded.json()) as {
      receiptFilePath: string;
    };
    expect(receiptFilePath.startsWith(`influnex/private/receipts/adv_1/${order.id}/`)).toBe(
      true
    );

    signInAs("adv_1", "ADVERTISER");
    const missingReceipt = await orderUserAction(
      jsonRequest("/api/v1/orders/user-action", {
        action: "SUBMIT_BANK_REF",
        orderCode: order.id,
        bankTransactionRef: "FAST-1001",
      })
    );
    expect(missingReceipt.status).toBe(400);

    signInAs("adv_1", "ADVERTISER");
    const declared = await orderUserAction(
      jsonRequest("/api/v1/orders/user-action", {
        action: "SUBMIT_BANK_REF",
        orderCode: order.id,
        bankTransactionRef: "FAST-1001",
        receiptFilePath,
      })
    );
    expect(declared.status).toBe(200);
    expect(readDoc("influnex_orders", order.id)).toMatchObject({
      status: "PAYMENT_REVIEW",
      bankTransactionRef: "FAST-1001",
      receiptFilePath,
    });

    signInAs("adv_1", "ADVERTISER");
    const opened = await getReceipt(
      new Request(
        `https://www.influnex.com.tr/api/v1/payments/receipts?path=${encodeURIComponent(receiptFilePath)}`,
        { headers: { authorization: "Bearer test-token" } }
      )
    );
    expect(opened.status).toBe(200);
    expect(opened.headers.get("Cache-Control")).toBe("private, no-store");

    signInAs("adv_other", "ADVERTISER");
    const stolen = await getReceipt(
      new Request(
        `https://www.influnex.com.tr/api/v1/payments/receipts?path=${encodeURIComponent(receiptFilePath)}`,
        { headers: { authorization: "Bearer test-token" } }
      )
    );
    expect(stolen.status).toBe(403);
  });

  it("blocks payout completion until the creator saves an IBAN", async () => {
    const order = await placedOrder();
    seedDoc("influnex_orders", order.id, {
      ...readDoc("influnex_orders", order.id),
      status: "PAYOUT_PENDING",
    });

    signInAs("admin_1", "ADMIN");
    const blocked = await transitionOrder(
      jsonRequest(`/api/v1/orders/${order.id}`, {
        targetStatus: "PAYOUT_COMPLETED",
        reason: "Hakediş ödendi",
        payoutTransactionRef: "PAYOUT-1",
      }),
      { params: Promise.resolve({ id: order.id }) }
    );
    expect(blocked.status).toBe(400);
    expect(readDoc("influnex_orders", order.id)?.status).toBe("PAYOUT_PENDING");

    seedDoc("influnex_privateCreatorProfiles", "creator_1", {
      tenantId: "influnex",
      iban: "TR330006100519786457841326",
    });
    signInAs("admin_1", "ADMIN");
    const paid = await transitionOrder(
      jsonRequest(`/api/v1/orders/${order.id}`, {
        targetStatus: "PAYOUT_COMPLETED",
        reason: "Hakediş ödendi",
        payoutTransactionRef: "PAYOUT-1",
      }),
      { params: Promise.resolve({ id: order.id }) }
    );
    expect(paid.status).toBe(200);
    expect(readDoc("influnex_orders", order.id)?.status).toBe("PAYOUT_COMPLETED");
  });
});
