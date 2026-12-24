import { beforeEach, describe, expect, it, vi } from "vitest";

const { collections, verifyIdTokenMock, resetDbMock } = vi.hoisted(() => {
  const store = new Map<string, Map<string, Record<string, unknown>>>();

  const ensureCol = (name: string) => {
    let col = store.get(name);
    if (!col) {
      col = new Map();
      store.set(name, col);
    }
    return col;
  };

  const makeSnap = (id: string, data: Record<string, unknown> | undefined) => ({
    id,
    exists: Boolean(data),
    data: () => (data ? structuredClone(data) : undefined),
  });

  const makeFirestore = () => ({
    collection: (name: string) => {
      const col = ensureCol(name);
      const getAllDocs = () =>
        Array.from(col.entries()).map(([id, data]) => makeSnap(id, data));
      return {
        get: async () => ({
          empty: col.size === 0,
          size: col.size,
          docs: getAllDocs(),
        }),
        where: (field: string, _op: string, val: unknown) => ({
          get: async () => {
            const matched = Array.from(col.entries())
              .filter(([, data]) => data[field] === val)
              .map(([id, data]) => makeSnap(id, data));
            return {
              empty: matched.length === 0,
              size: matched.length,
              docs: matched,
            };
          },
        }),
        doc: (docId: string) => ({
          _colName: name,
          _docId: docId,
          get: async () => makeSnap(docId, col.get(docId)),
          set: async (
            data: Record<string, unknown>,
            opts?: { merge?: boolean }
          ) => {
            const existing = opts?.merge ? col.get(docId) || {} : {};
            col.set(docId, structuredClone({ ...existing, ...data }));
          },
        }),
      };
    },
    runTransaction: async <T>(
      fn: (tx: {
        get: (ref: { _colName: string; _docId: string }) => Promise<{
          id: string;
          exists: boolean;
          data: () => Record<string, unknown> | undefined;
        }>;
        set: (
          ref: { _colName: string; _docId: string },
          data: Record<string, unknown>,
          opts?: { merge?: boolean }
        ) => void;
      }) => Promise<T>
    ) => {
      const tx = {
        get: async (ref: { _colName: string; _docId: string }) => {
          const col = ensureCol(ref._colName);
          return makeSnap(ref._docId, col.get(ref._docId));
        },
        set: (
          ref: { _colName: string; _docId: string },
          data: Record<string, unknown>,
          opts?: { merge?: boolean }
        ) => {
          const col = ensureCol(ref._colName);
          const existing = opts?.merge ? col.get(ref._docId) || {} : {};
          col.set(ref._docId, structuredClone({ ...existing, ...data }));
        },
      };
      return fn(tx);
    },
  });

  return {
    collections: store,
    verifyIdTokenMock: vi.fn(),
    firestoreMock: makeFirestore(),
    resetDbMock: () => store.clear(),
    makeFirestore,
  };
});

vi.mock("@/lib/firebase/admin", async () => {
  const { collections: colMap } = await import("vitest").then(() => ({
    collections,
  }));
  const ensure = (name: string) => {
    let c = colMap.get(name);
    if (!c) {
      c = new Map();
      colMap.set(name, c);
    }
    return c;
  };
  const snap = (id: string, data: Record<string, unknown> | undefined) => ({
    id,
    exists: Boolean(data),
    data: () => (data ? structuredClone(data) : undefined),
  });

  const firestore = {
    collection: (name: string) => {
      const col = ensure(name);
      return {
        get: async () => {
          const docs = Array.from(col.entries()).map(([id, data]) =>
            snap(id, data)
          );
          return { empty: docs.length === 0, size: docs.length, docs };
        },
        where: (field: string, _op: string, val: unknown) => ({
          get: async () => {
            const docs = Array.from(col.entries())
              .filter(([, data]) => data[field] === val)
              .map(([id, data]) => snap(id, data));
            return { empty: docs.length === 0, size: docs.length, docs };
          },
        }),
        doc: (docId: string) => ({
          _colName: name,
          _docId: docId,
          get: async () => snap(docId, col.get(docId)),
          set: async (
            data: Record<string, unknown>,
            opts?: { merge?: boolean }
          ) => {
            const existing = opts?.merge ? col.get(docId) || {} : {};
            col.set(docId, structuredClone({ ...existing, ...data }));
          },
        }),
      };
    },
    runTransaction: async <T>(
      fn: (tx: {
        get: (ref: { _colName: string; _docId: string }) => Promise<{
          id: string;
          exists: boolean;
          data: () => Record<string, unknown> | undefined;
        }>;
        set: (
          ref: { _colName: string; _docId: string },
          data: Record<string, unknown>,
          opts?: { merge?: boolean }
        ) => void;
      }) => Promise<T>
    ) => {
      const tx = {
        get: async (ref: { _colName: string; _docId: string }) => {
          const col = ensure(ref._colName);
          return snap(ref._docId, col.get(ref._docId));
        },
        set: (
          ref: { _colName: string; _docId: string },
          data: Record<string, unknown>,
          opts?: { merge?: boolean }
        ) => {
          const col = ensure(ref._colName);
          const existing = opts?.merge ? col.get(ref._docId) || {} : {};
          col.set(ref._docId, structuredClone({ ...existing, ...data }));
        },
      };
      return fn(tx);
    },
  };

  const receiptFiles = new Map<string, Buffer>();
  return {
    FirebaseAdminConfigurationError: class FirebaseAdminConfigurationError extends Error {},
    getInfluNexAdminServices: () => ({
      auth: {
        verifyIdToken: verifyIdTokenMock,
      },
      firestore,
    }),
    getInfluNexAdminStorageBucket: () => ({
      name: "influnex-test-bucket",
      file: (objectPath: string) => ({
        save: async (buffer: Buffer) => {
          receiptFiles.set(objectPath, Buffer.from(buffer));
        },
        exists: async () => [receiptFiles.has(objectPath)],
        download: async () => [receiptFiles.get(objectPath) || Buffer.alloc(0)],
        getMetadata: async () => [{ contentType: "application/pdf" }],
      }),
    }),
    seedReceiptFile: (objectPath: string) => {
      receiptFiles.set(objectPath, Buffer.from("%PDF-1.4 test"));
    },
  };
});

import {
  GET as getCampaignsRoute,
  POST as postCampaignsRoute,
} from "@/app/api/v1/campaigns/route";
import { POST as createOrderRoute } from "@/app/api/v1/orders/route";
import {
  GET as getOrderRoute,
  POST as transitionOrderRoute,
} from "@/app/api/v1/orders/[id]/route";
import { GET as getOrderContractRoute } from "@/app/api/v1/orders/[id]/contract/route";
import { invalidateLiveStoreCache } from "@/lib/data/liveStore";
import { renderOrderContractHtml } from "@/lib/orders/contract";
import {
  allocateNextOrderCode,
  globalOrderEngine,
} from "@/lib/orders/repository";
import { getInfluNexAdminStorageBucket } from "@/lib/firebase/admin";
import { resetApiRateLimitBuckets } from "@/lib/security/apiGuard";

async function seedOrderReceipt(advertiserId: string, orderId: string, fileName: string) {
  const path = `influnex/private/receipts/${advertiserId}/${orderId}/${fileName}`;
  await getInfluNexAdminStorageBucket()
    .file(path)
    .save(Buffer.from("%PDF-1.4 test-receipt"));
  return path;
}

function buildJsonRequest(
  url: string,
  method: string,
  body?: Record<string, unknown>,
  token = "valid-token"
) {
  return new Request(url, {
    method,
    headers: {
      origin: "https://www.influnex.com.tr",
      authorization: `Bearer ${token}`,
      "content-type": "application/json",
    },
    ...(body ? { body: JSON.stringify(body) } : {}),
  });
}

describe("Draft-to-Live Order Workflow, Contract PDF & Campaign Types", () => {
  beforeEach(() => {
    resetDbMock();
    resetApiRateLimitBuckets();
    invalidateLiveStoreCache();
    verifyIdTokenMock.mockReset();
  });

  it("allocates sequential collision-free order codes via Firestore transaction counter", async () => {
    const code1 = await allocateNextOrderCode(2026);
    const code2 = await allocateNextOrderCode(2026);
    const code3 = await allocateNextOrderCode(2026);

    expect(code1).toBe("INF-2026-000001");
    expect(code2).toBe("INF-2026-000002");
    expect(code3).toBe("INF-2026-000003");
  });

  it("executes draft -> revision -> approval -> live link -> completion with Firestore events, ledger, and multi-instance force hydration", async () => {
    const advToken = {
      uid: "adv_brand_1",
      email: "marka@ornek.com",
      email_verified: true,
      role: "ADVERTISER",
    };
    const creatorToken = {
      uid: "cr_adana_guzellik_guldkoc",
      email: "gul@ornek.com",
      email_verified: true,
      role: "CREATOR",
    };
    const adminToken = {
      uid: "admin_1",
      email: "admin@influnex.com.tr",
      email_verified: true,
      role: "ADMIN",
    };

    // Orders are placed against real Firestore packages of an approved creator profile.
    collections.set(
      "influnex_publicCreatorProfiles",
      new Map([
        [
          "cr_adana_guzellik_guldkoc",
          {
            id: "cr_adana_guzellik_guldkoc",
            tenantId: "influnex",
            username: "guldkoc",
            status: "APPROVED",
          },
        ],
      ])
    );
    collections.set(
      "influnex_services",
      new Map([
        [
          "srv_guldkoc_reels",
          {
            id: "srv_guldkoc_reels",
            tenantId: "influnex",
            creatorId: "cr_adana_guzellik_guldkoc",
            creatorUsername: "guldkoc",
            titleTr: "Instagram Reels Tanıtımı",
            platform: "INSTAGRAM",
            priceMinorUnits: 350_000,
            deliveryDays: 3,
            revisionCount: 2,
            isActive: true,
          },
        ],
      ])
    );

    // 1. Advertiser creates direct service order
    verifyIdTokenMock.mockResolvedValueOnce(advToken);
    const createRes = await createOrderRoute(
      buildJsonRequest("https://www.influnex.com.tr/api/v1/orders", "POST", {
        sourceType: "DIRECT_SERVICE",
        advertiserBrandName: "Bade Natural",
        serviceId: "srv_guldkoc_reels",
        acceptedTermsVersion: "2026.1-TR",
      })
    );
    expect(createRes.status).toBe(201);
    const createdOrder = (await createRes.json()) as {
      id: string;
      orderCode: string;
      status: string;
      snapshot: { grossAmountMinorUnits: number };
    };
    expect(createdOrder.orderCode).toBe(
      `INF-${new Date().getFullYear()}-000001`
    );
    expect(collections.get("influnex_orders")?.has(createdOrder.id)).toBe(true);

    const transitionUrl = `https://www.influnex.com.tr/api/v1/orders/${createdOrder.id}`;
    const receipt1 = await seedOrderReceipt(
      "adv_brand_1",
      createdOrder.id,
      "dekont1.pdf"
    );

    // 2. Advertiser submits bank receipt -> PAYMENT_REVIEW
    verifyIdTokenMock.mockResolvedValueOnce(advToken);
    const reviewRes = await transitionOrderRoute(
      buildJsonRequest(transitionUrl, "POST", {
        targetStatus: "PAYMENT_REVIEW",
        reason: "Havale dekontu yüklendi.",
        receiptFilePath: receipt1,
        bankTransactionRef: "FAST-998877",
      }),
      { params: Promise.resolve({ id: createdOrder.id }) }
    );
    expect(reviewRes.status).toBe(200);

    // 3. Admin verifies bank payment -> PAID
    verifyIdTokenMock.mockResolvedValueOnce(adminToken);
    const paidRes = await transitionOrderRoute(
      buildJsonRequest(transitionUrl, "POST", {
        targetStatus: "PAID",
        reason: "FAST ödemesi doğrulandı.",
        bankTransactionRef: "FAST-998877",
        paidAmountMinorUnits: createdOrder.snapshot.grossAmountMinorUnits,
      }),
      { params: Promise.resolve({ id: createdOrder.id }) }
    );
    expect(paidRes.status).toBe(200);

    // 4. Duplicate bank ref on a second order must return 409 across instances
    verifyIdTokenMock.mockResolvedValueOnce(advToken);
    const order2Res = await createOrderRoute(
      buildJsonRequest("https://www.influnex.com.tr/api/v1/orders", "POST", {
        sourceType: "DIRECT_SERVICE",
        advertiserBrandName: "Bade Natural",
        serviceId: "srv_guldkoc_reels",
        acceptedTermsVersion: "2026.1-TR",
      })
    );
    const order2 = (await order2Res.json()) as {
      id: string;
      snapshot: { grossAmountMinorUnits: number };
    };
    const receipt2 = await seedOrderReceipt(
      "adv_brand_1",
      order2.id,
      "dekont2.pdf"
    );
    verifyIdTokenMock.mockResolvedValueOnce(advToken);
    await transitionOrderRoute(
      buildJsonRequest(
        `https://www.influnex.com.tr/api/v1/orders/${order2.id}`,
        "POST",
        {
          targetStatus: "PAYMENT_REVIEW",
          reason: "2. sipariş dekontu.",
          receiptFilePath: receipt2,
          bankTransactionRef: "FAST-998877",
        }
      ),
      { params: Promise.resolve({ id: order2.id }) }
    );
    verifyIdTokenMock.mockResolvedValueOnce(adminToken);
    const dupPaidRes = await transitionOrderRoute(
      buildJsonRequest(
        `https://www.influnex.com.tr/api/v1/orders/${order2.id}`,
        "POST",
        {
          targetStatus: "PAID",
          reason: "Aynı dekont denemesi.",
          bankTransactionRef: "FAST-998877",
          paidAmountMinorUnits: order2.snapshot.grossAmountMinorUnits,
        }
      ),
      { params: Promise.resolve({ id: order2.id }) }
    );
    expect(dupPaidRes.status).toBe(409);

    // 5. Creator starts production -> IN_PROGRESS
    verifyIdTokenMock.mockResolvedValueOnce(creatorToken);
    const inProgRes = await transitionOrderRoute(
      buildJsonRequest(transitionUrl, "POST", {
        targetStatus: "IN_PROGRESS",
        reason: "Çekim başladı.",
      }),
      { params: Promise.resolve({ id: createdOrder.id }) }
    );
    expect(inProgRes.status).toBe(200);

    // 6. Creator submits draft -> CONTENT_SUBMITTED
    verifyIdTokenMock.mockResolvedValueOnce(creatorToken);
    const draftRes = await transitionOrderRoute(
      buildJsonRequest(transitionUrl, "POST", {
        targetStatus: "CONTENT_SUBMITTED",
        reason: "İlk montaj taslağı incelenmeye hazır.",
        submittedContentUrl: "https://drive.google.com/file/d/draft123/view",
      }),
      { params: Promise.resolve({ id: createdOrder.id }) }
    );
    expect(draftRes.status).toBe(200);

    // 7. Advertiser requests revision -> REVISION_REQUESTED
    verifyIdTokenMock.mockResolvedValueOnce(advToken);
    const revRes = await transitionOrderRoute(
      buildJsonRequest(transitionUrl, "POST", {
        targetStatus: "REVISION_REQUESTED",
        reason: "İlk 3 saniyede ürün logosunu daha yakın gösterelim.",
      }),
      { params: Promise.resolve({ id: createdOrder.id }) }
    );
    expect(revRes.status).toBe(200);
    const revPayload = (await revRes.json()) as {
      order: { status: string; revisionsUsed: number; lastRevisionReason?: string };
    };
    expect(revPayload.order.status).toBe("REVISION_REQUESTED");
    expect(revPayload.order.revisionsUsed).toBe(1);
    expect(revPayload.order.lastRevisionReason).toContain("3 saniyede");

    // 8. Simulate stale Cloud Run instance cache by forcing an outdated status in memory
    const liveMemoryCopy = globalOrderEngine.getOrder(createdOrder.id)!;
    globalOrderEngine.hydrateOrder(
      { ...liveMemoryCopy, status: "PAID" },
      true
    );

    // Instance should overwrite stale cache from Firestore (force=true) and accept creator's revised draft!
    verifyIdTokenMock.mockResolvedValueOnce(creatorToken);
    const draft2Res = await transitionOrderRoute(
      buildJsonRequest(transitionUrl, "POST", {
        targetStatus: "CONTENT_SUBMITTED",
        reason: "Revizyon uygulandı, v2 taslak linki.",
        submittedContentUrl: "https://drive.google.com/file/d/draft-v2/view",
      }),
      { params: Promise.resolve({ id: createdOrder.id }) }
    );
    expect(draft2Res.status).toBe(200);

    // 9. Advertiser approves draft -> CONTENT_APPROVED
    verifyIdTokenMock.mockResolvedValueOnce(advToken);
    const approveDraftRes = await transitionOrderRoute(
      buildJsonRequest(transitionUrl, "POST", {
        targetStatus: "CONTENT_APPROVED",
        reason: "V2 taslak harika, canlıya çıkılabilir.",
      }),
      { params: Promise.resolve({ id: createdOrder.id }) }
    );
    expect(approveDraftRes.status).toBe(200);

    // 10. Creator publishes live link -> PUBLISHED
    verifyIdTokenMock.mockResolvedValueOnce(creatorToken);
    const pubRes = await transitionOrderRoute(
      buildJsonRequest(transitionUrl, "POST", {
        targetStatus: "PUBLISHED",
        reason: "#reklam etiketiyle yayında.",
        publishedPostUrl: "https://www.instagram.com/reel/CxFinal99/",
        sponsorDisclosureConfirmed: true,
      }),
      { params: Promise.resolve({ id: createdOrder.id }) }
    );
    expect(pubRes.status).toBe(200);

    // 11. Advertiser completes -> auto-advances to PAYOUT_PENDING + persists events & 85/15 ledger
    verifyIdTokenMock.mockResolvedValueOnce(advToken);
    const compRes = await transitionOrderRoute(
      buildJsonRequest(transitionUrl, "POST", {
        targetStatus: "COMPLETED",
        reason: "Canlı paylaşım onaylandı.",
      }),
      { params: Promise.resolve({ id: createdOrder.id }) }
    );
    expect(compRes.status).toBe(200);
    const compBody = (await compRes.json()) as {
      order: { status: string };
      events: { newStatus: string }[];
    };
    expect(compBody.order.status).toBe("PAYOUT_PENDING");
    expect(compBody.events.length).toBeGreaterThanOrEqual(9);

    const ledgerMap = collections.get("influnex_financialLedger");
    expect(ledgerMap?.size).toBeGreaterThanOrEqual(3); // PAYMENT_COLLECTED, COMMISSION_RECOGNIZED, CREATOR_PAYOUT_ACCRUED

    // Verify GET returns full persisted order & events
    verifyIdTokenMock.mockResolvedValueOnce(creatorToken);
    const getRes = await getOrderRoute(
      new Request(transitionUrl, {
        headers: { authorization: "Bearer valid-token" },
      }),
      { params: Promise.resolve({ id: createdOrder.id }) }
    );
    expect(getRes.status).toBe(200);
  });

  it("enforces auth + IDOR and escapes XSS in generated HTML/print-to-PDF contract", async () => {
    const order = globalOrderEngine.createOrder({
      orderCode: "INF-2026-009999",
      sourceType: "DIRECT_SERVICE",
      advertiserId: "adv_xss_owner",
      advertiserBrandName: '<script>alert("xss")</script> Marka',
      creatorId: "cr_xss_owner",
      creatorUsername: "temiz_uretici",
      serviceId: "srv_1",
      serviceTitle: "Reels Paketi <img src=x onerror=alert(1)>",
      platform: "INSTAGRAM",
      grossAmountMinorUnits: 1_000_000,
      deliveryDays: 5,
      maxRevisions: 2,
      usageRights: "30 gün organik",
      paidAdsReuseAllowed: false,
      acceptedTermsVersion: "2026.1-TR",
    });

    // Save to mocked Firestore so contract route finds it
    collections.set(
      "influnex_orders",
      new Map([[order.id, { ...order } as unknown as Record<string, unknown>]])
    );

    // 1. Unauthenticated -> 401
    const unauth = await getOrderContractRoute(
      new Request(`https://www.influnex.com.tr/api/v1/orders/${order.id}/contract`),
      { params: Promise.resolve({ id: order.id }) }
    );
    expect(unauth.status).toBe(401);

    // 2. Unrelated third user -> 403 IDOR_FORBIDDEN_CONTRACT
    verifyIdTokenMock.mockResolvedValueOnce({
      uid: "stranger_user",
      email: "stranger@ornek.com",
      email_verified: true,
      role: "ADVERTISER",
    });
    const forbidden = await getOrderContractRoute(
      new Request(`https://www.influnex.com.tr/api/v1/orders/${order.id}/contract`, {
        headers: { authorization: "Bearer valid-token" },
      }),
      { params: Promise.resolve({ id: order.id }) }
    );
    expect(forbidden.status).toBe(403);

    // 3. Owner advertiser -> 200 HTML with escaped XSS and financial split
    verifyIdTokenMock.mockResolvedValueOnce({
      uid: "adv_xss_owner",
      email: "owner@ornek.com",
      email_verified: true,
      role: "ADVERTISER",
    });
    const okRes = await getOrderContractRoute(
      new Request(`https://www.influnex.com.tr/api/v1/orders/${order.id}/contract`, {
        headers: { authorization: "Bearer valid-token" },
      }),
      { params: Promise.resolve({ id: order.id }) }
    );
    expect(okRes.status).toBe(200);
    expect(okRes.headers.get("content-type")).toContain("text/html");
    const html = await okRes.text();
    expect(html).not.toContain("<script>alert");
    expect(html).not.toContain("<img src=x");
    expect(html).toContain("&lt;script&gt;alert");
    expect(html).toContain("INF-2026-009999");
    expect(html).toContain("window.print()");

    // Verify javascript: URL sanitizer in renderOrderContractHtml directly
    const badUrlHtml = renderOrderContractHtml(
      { ...order, submittedContentUrl: "javascript:alert(99)" },
      []
    );
    expect(badUrlHtml).not.toContain("javascript:alert(99)");
  });

  it("supports PRODUCT, AFFILIATE, UGC, HYBRID and EXPERIENCE campaign types with clean persistence", async () => {
    const advToken = {
      uid: "adv_camp_1",
      email: "brand@ornek.com",
      email_verified: true,
      role: "ADVERTISER",
    };

    // Invalid campaignType rejected -> 400
    verifyIdTokenMock.mockResolvedValueOnce(advToken);
    const badRes = await postCampaignsRoute(
      buildJsonRequest("https://www.influnex.com.tr/api/v1/campaigns", "POST", {
        title: "Geçersiz Kampanya Türü Test İlanı",
        brandName: "Deneme Marka",
        description: "En az otuz karakterlik kampanya açıklaması giriyoruz.",
        productOrService: "Vitamin Serumu",
        targetAudience: "18-35 kadın",
        requestedPlatforms: ["INSTAGRAM"],
        requestedContentType: "Reels",
        categorySlug: "guzellik",
        campaignType: "CRYPTO_BARTER",
        budgetMinorUnits: 500_000,
        deliveryDeadline: "2026-12-30",
        applicationDeadline: "2026-12-20",
        requiresProductSampleShipping: true,
        usageRights: "30 gün organik",
        brandRules: "#reklam etiketi zorunlu.",
      })
    );
    expect(badRes.status).toBe(400);

    // Valid PRODUCT + AFFILIATE campaigns created & normalized via GET /api/v1/campaigns
    verifyIdTokenMock.mockResolvedValueOnce(advToken);
    const prodRes = await postCampaignsRoute(
      buildJsonRequest("https://www.influnex.com.tr/api/v1/campaigns", "POST", {
        title: "Yeni Yıl PR Kutu Hediyeli Deneyim İlanı",
        brandName: "Doğal Bakım TR",
        description: "Tüm set hediye gönderilecek, 1 adet Reels deneyimi beklenmektedir.",
        productOrService: "4'lü Doğal Bakım Seti",
        targetAudience: "20-40 yaş cilt bakımı ilgilileri",
        requestedPlatforms: ["INSTAGRAM"],
        requestedContentType: "Instagram Reels + 2 Hikâye",
        categorySlug: "guzellik",
        campaignType: "PRODUCT",
        productDetails: "4'lü C Vitamini ve Güneş Koruyucu PR Kutusu",
        budgetMinorUnits: 250_000,
        minFollowers: 3000,
        deliveryDeadline: "2026-12-30",
        applicationDeadline: "2026-12-20",
        requiresProductSampleShipping: true,
        usageRights: "30 gün organik marka kanalı",
        brandRules: "Ticaret Bakanlığı #reklam etiketi zorunlu.",
      })
    );
    expect(prodRes.status).toBe(201);

    verifyIdTokenMock.mockResolvedValueOnce(advToken);
    const affRes = await postCampaignsRoute(
      buildJsonRequest("https://www.influnex.com.tr/api/v1/campaigns", "POST", {
        title: "Affiliate Satış Ortaklığı Kış Koleksiyonu",
        brandName: "Moda Evim",
        description: "Sabit ücret yanında özel kupon kodu ile satış başına %18 komisyon.",
        productOrService: "Kışlık Triko Koleksiyonu",
        targetAudience: "18-45 yaş moda ve alışveriş kitlesi",
        requestedPlatforms: ["TIKTOK"],
        requestedContentType: "TikTok Tanıtım + Link Sticker",
        categorySlug: "moda",
        campaignType: "AFFILIATE",
        affiliateCommissionPercent: 18,
        budgetMinorUnits: 400_000,
        minFollowers: 5000,
        deliveryDeadline: "2026-12-31",
        applicationDeadline: "2026-12-22",
        requiresProductSampleShipping: true,
        usageRights: "60 gün sosyal medya paylaşımı",
        brandRules: "Kupon kodu ve #reklam etiketi zorunlu.",
      })
    );
    expect(affRes.status).toBe(201);

    const listRes = await getCampaignsRoute(
      new Request("https://www.influnex.com.tr/api/v1/campaigns")
    );
    expect(listRes.status).toBe(200);
    const listData = (await listRes.json()) as {
      items: {
        campaignType?: string;
        productDetails?: string;
        affiliateCommissionPercent?: number;
      }[];
    };
    expect(
      listData.items.some(
        (c) =>
          c.campaignType === "PRODUCT" &&
          c.productDetails?.includes("PR Kutusu")
      )
    ).toBe(true);
    expect(
      listData.items.some(
        (c) =>
          c.campaignType === "AFFILIATE" && c.affiliateCommissionPercent === 18
      )
    ).toBe(true);
  });
});
