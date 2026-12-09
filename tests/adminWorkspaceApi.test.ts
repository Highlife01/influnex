import { beforeEach, describe, expect, it, vi } from "vitest";
import { SUPER_ADMIN_EMAIL } from "@/lib/auth/roles";

const {
  verifyIdTokenMock,
  setDocMock,
  deleteDocMock,
  getCollectionMock,
} = vi.hoisted(() => ({
  verifyIdTokenMock: vi.fn(),
  setDocMock: vi.fn(),
  deleteDocMock: vi.fn(),
  getCollectionMock: vi.fn(),
}));

vi.mock("@/lib/firebase/admin", () => ({
  FirebaseAdminConfigurationError: class FirebaseAdminConfigurationError extends Error {},
  getInfluNexAdminServices: () => ({
    auth: { verifyIdToken: verifyIdTokenMock },
    firestore: {
      collection: (name: string) => ({
        get: () => getCollectionMock(name),
        // Nothing is stored in this mock, so lookups find no existing document.
        where: () => ({ get: async () => ({ empty: true, size: 0, docs: [] }) }),
        doc: (docId: string) => ({
          get: async () => ({ id: docId, exists: false, data: () => undefined }),
          set: (data: unknown, opts?: unknown) => setDocMock(name, docId, data, opts),
          delete: () => deleteDocMock(name, docId),
        }),
      }),
    },
  }),
}));

import { GET, POST } from "@/app/api/v1/admin/workspace/route";
import { resetApiRateLimitBuckets } from "@/lib/security/apiGuard";

describe("Admin Workspace API (/api/v1/admin/workspace)", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    resetApiRateLimitBuckets();
  });

  it("blocks unauthenticated and non-admin callers while granting universal access to cebrailkara@gmail.com", async () => {
    const unauthRes = await GET(
      new Request("https://www.influnex.com.tr/api/v1/admin/workspace")
    );
    expect(unauthRes.status).toBe(401);

    verifyIdTokenMock.mockResolvedValueOnce({
      uid: "adv_1",
      email: "marka@ornek.com",
      email_verified: true,
      role: "ADVERTISER",
    });
    const forbiddenRes = await GET(
      new Request("https://www.influnex.com.tr/api/v1/admin/workspace", {
        headers: { authorization: "Bearer non-admin-token" },
      })
    );
    expect(forbiddenRes.status).toBe(403);

    verifyIdTokenMock.mockResolvedValueOnce({
      uid: "superadmin_uid",
      email: SUPER_ADMIN_EMAIL,
      email_verified: true,
    });
    getCollectionMock.mockResolvedValue({ docs: [] });

    const okGet = await GET(
      new Request("https://www.influnex.com.tr/api/v1/admin/workspace", {
        headers: { authorization: "Bearer superadmin-token" },
      })
    );
    expect(okGet.status).toBe(200);
    const body = await okGet.json();
    expect(body.tenantId).toBe("influnex");
    expect(getCollectionMock).toHaveBeenCalledWith("influnex_orders");
    expect(getCollectionMock).toHaveBeenCalledWith("influnex_campaigns");
    expect(getCollectionMock).toHaveBeenCalledWith("influnex_publicCreatorProfiles");
    expect(getCollectionMock).toHaveBeenCalledWith("influnex_privateCreatorProfiles");
    expect(getCollectionMock).toHaveBeenCalledWith("influnex_advertiserProfiles");
    expect(getCollectionMock).toHaveBeenCalledWith("influnex_services");
    expect(getCollectionMock).toHaveBeenCalledWith("influnex_users");
    expect(getCollectionMock).toHaveBeenCalledWith("influnex_proposals");
    expect(getCollectionMock).toHaveBeenCalledWith("influnex_financialLedger");
    expect(getCollectionMock).toHaveBeenCalledWith("influnex_orderEvents");
    expect(getCollectionMock).toHaveBeenCalledWith("influnex_adminAuditLogs");
    expect(Array.isArray(body.users)).toBe(true);
    expect(Array.isArray(body.proposals)).toBe(true);
    expect(Array.isArray(body.ledgerEntries)).toBe(true);
    expect(Array.isArray(body.orderEvents)).toBe(true);
    expect(Array.isArray(body.auditLogs)).toBe(true);
    expect(typeof body.advertiserProfiles).toBe("object");

    verifyIdTokenMock.mockResolvedValueOnce({
      uid: "gul_superadmin_uid",
      email: "guldanekoc04@gmail.com",
      email_verified: true,
    });
    const gulOkGet = await GET(
      new Request("https://www.influnex.com.tr/api/v1/admin/workspace", {
        headers: { authorization: "Bearer gul-superadmin-token" },
      })
    );
    expect(gulOkGet.status).toBe(200);
  });

  it("lets SuperAdmin record a real order under a server-issued code and never hard-deletes orders", async () => {
    const issuedCode = `INF-${new Date().getFullYear()}-000001`;
    verifyIdTokenMock.mockResolvedValue({
      uid: "superadmin_uid",
      email: SUPER_ADMIN_EMAIL,
      email_verified: true,
    });
    setDocMock.mockResolvedValue(undefined);

    const postRes = await POST(
      new Request("https://www.influnex.com.tr/api/v1/admin/workspace", {
        method: "POST",
        headers: {
          origin: "https://www.influnex.com.tr",
          authorization: "Bearer superadmin-token",
          "content-type": "application/json",
        },
        body: JSON.stringify({
          action: "UPSERT_ORDER",
          order: {
            orderCode: "INF-2026-000001",
            brandName: "Gerçek Marka A.Ş.",
            creatorName: "Gül Koç (@guldkoc)",
            serviceTitle: "Instagram Reels Tanıtımı",
            grossTl: 3500,
            bankTransactionRef: "TR-FAST-998877",
            state: "PAYMENT_REVIEW",
            adDisclosureVerified: false,
            createdAt: "27.11.2026 23:10",
          },
        }),
      })
    );
    expect(postRes.status).toBe(200);
    expect(setDocMock).toHaveBeenCalledWith(
      "influnex_orders",
      issuedCode,
      expect.objectContaining({
        tenantId: "influnex",
        orderCode: issuedCode,
        updatedBy: "superadmin_uid",
      }),
      undefined
    );

    const delRes = await POST(
      new Request("https://www.influnex.com.tr/api/v1/admin/workspace", {
        method: "POST",
        headers: {
          origin: "https://www.influnex.com.tr",
          authorization: "Bearer superadmin-token",
          "content-type": "application/json",
        },
        body: JSON.stringify({
          action: "DELETE_ORDER",
          orderCode: "INF-2026-000001",
        }),
      })
    );
    expect(delRes.status).toBe(404);
    expect(deleteDocMock).not.toHaveBeenCalled();
  });

  it("persists real creators and campaigns with tenant isolation through /api/v1/admin/workspace", async () => {
    verifyIdTokenMock.mockResolvedValue({
      uid: "superadmin_uid",
      email: SUPER_ADMIN_EMAIL,
      email_verified: true,
    });
    setDocMock.mockResolvedValue(undefined);

    const creatorRes = await POST(
      new Request("https://www.influnex.com.tr/api/v1/admin/workspace", {
        method: "POST",
        headers: {
          origin: "https://www.influnex.com.tr",
          authorization: "Bearer superadmin-token",
          "content-type": "application/json",
        },
        body: JSON.stringify({
          action: "UPSERT_CREATOR",
          creator: {
            id: "cr_real_ayse",
            displayName: "Ayşe Kaya",
            username: "aysekaya",
            citySlug: "istanbul",
            cityNameTr: "İstanbul",
            categorySlugs: ["guzellik"],
            platforms: ["INSTAGRAM", "UGC"],
            primaryPlatform: "INSTAGRAM",
            totalFollowers: 24500,
            averageEngagementRate: 6.2,
            startingPriceMinorUnits: 350_000,
            headlineTr: "İstanbul Güzellik & UGC İçerik Üreticisi",
            bioTr: "Gerçek marka kampanyaları için yüksek dönüşümlü Reels ve UGC videoları.",
            avatarUrl: "/creators/guldkoc.jpg",
            offersUgc: true,
            status: "APPROVED",
          },
        }),
      })
    );
    expect(creatorRes.status).toBe(200);
    expect(setDocMock).toHaveBeenCalledWith(
      "influnex_publicCreatorProfiles",
      "cr_real_ayse",
      expect.objectContaining({
        tenantId: "influnex",
        username: "aysekaya",
        updatedBy: "superadmin_uid",
      }),
      undefined
    );

    const campaignRes = await POST(
      new Request("https://www.influnex.com.tr/api/v1/admin/workspace", {
        method: "POST",
        headers: {
          origin: "https://www.influnex.com.tr",
          authorization: "Bearer superadmin-token",
          "content-type": "application/json",
        },
        body: JSON.stringify({
          action: "UPSERT_CAMPAIGN",
          campaign: {
            id: "cmp_real_1",
            title: "Kış Bakım Serisi Reels Kampanyası",
            brandName: "Anadolu Kozmetik",
            requestedPlatforms: ["INSTAGRAM"],
            requestedContentType: "Instagram Reels",
            budgetMinorUnits: 1_500_000,
            deliveryDeadline: "2026-12-25",
            status: "OPEN",
          },
        }),
      })
    );
    expect(campaignRes.status).toBe(200);
    expect(setDocMock).toHaveBeenCalledWith(
      "influnex_campaigns",
      "cmp_real_1",
      expect.objectContaining({
        tenantId: "influnex",
        brandName: "Anadolu Kozmetik",
        status: "OPEN",
      }),
      { merge: true }
    );

    const emailRes = await POST(
      new Request("https://www.influnex.com.tr/api/v1/admin/workspace", {
        method: "POST",
        headers: {
          origin: "https://www.influnex.com.tr",
          authorization: "Bearer superadmin-token",
          "content-type": "application/json",
        },
        body: JSON.stringify({
          action: "UPSERT_CREATOR_EMAIL",
          creatorId: "cr_real_ayse",
          privateEmail: "ayse@ornek.com",
        }),
      })
    );
    expect(emailRes.status).toBe(200);
    expect(setDocMock).toHaveBeenCalledWith(
      "influnex_privateCreatorProfiles",
      "cr_real_ayse",
      expect.objectContaining({
        tenantId: "influnex",
        creatorId: "cr_real_ayse",
        privateEmail: "ayse@ornek.com",
      }),
      { merge: true }
    );
  });
});
