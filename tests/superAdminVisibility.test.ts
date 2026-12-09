import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("@/lib/firebase/admin", async () => {
  const { fakeAuth, fakeFirestore } = await import("./helpers/fakeAdmin");
  return {
    FirebaseAdminConfigurationError: class FirebaseAdminConfigurationError extends Error {},
    getInfluNexAdminServices: () => ({ auth: fakeAuth, firestore: fakeFirestore }),
  };
});

import { GET as adminWorkspaceGet } from "@/app/api/v1/admin/workspace/route";
import { normalizeRemoteOrders } from "@/components/dashboard/dashboardTypes";
import { resetApiRateLimitBuckets } from "@/lib/security/apiGuard";
import {
  jsonRequest,
  resetFakeAdmin,
  seedDoc,
  signInAs,
} from "./helpers/fakeAdmin";

describe("SuperAdmin full visibility", () => {
  beforeEach(() => {
    resetFakeAdmin();
    resetApiRateLimitBuckets();
  });

  it("returns advertiserProfiles, privatePayouts, sorted proposals/ledger/events, and capped auditLogs to SuperAdmin", async () => {
    seedDoc("influnex_advertiserProfiles", "adv_1", {
      tenantId: "influnex",
      brandName: "Noir Parfüm",
      companyName: "Melayra Kozmetik A.Ş.",
      website: "https://noirparfum.example",
      privateEmail: "melayrakozmetik@gmail.com",
      phone: "+905321112233",
      updatedAt: "2026-12-08T11:33:00.000Z",
    });

    seedDoc("influnex_privateCreatorProfiles", "cr_1", {
      tenantId: "influnex",
      privateEmail: "creator@example.com",
      phone: "+905551112233",
      iban: "TR330006100519786457841326",
      bankName: "Ziraat Bankası",
      bankAccountHolder: "Merve Turgut",
      taxStatus: "INDIVIDUAL_WITHHOLDING",
      taxOffice: "Tekirdağ",
      taxNumber: "1234567890",
    });

    seedDoc("influnex_proposals", "prp_old", {
      tenantId: "influnex",
      campaignId: "cmp_1",
      creatorId: "cr_1",
      priceMinorUnits: 350000,
      createdAt: "2026-12-08T10:00:00.000Z",
      status: "PENDING",
    });
    seedDoc("influnex_proposals", "prp_new", {
      tenantId: "influnex",
      campaignId: "cmp_2",
      creatorId: "cr_2",
      priceMinorUnits: 450000,
      createdAt: "2026-12-09T12:00:00.000Z",
      status: "ACCEPTED",
    });

    seedDoc("influnex_financialLedger", "led_old", {
      tenantId: "influnex",
      orderCode: "INF-2026-0001",
      entryType: "PAYMENT_COLLECTED",
      amountMinorUnits: 100000,
      direction: "CREDIT",
      createdAt: "2026-12-08T09:00:00.000Z",
    });
    seedDoc("influnex_financialLedger", "led_new", {
      tenantId: "influnex",
      orderCode: "INF-2026-0001",
      entryType: "COMMISSION_RECOGNIZED",
      amountMinorUnits: 15000,
      direction: "CREDIT",
      createdAt: "2026-12-09T13:00:00.000Z",
    });

    seedDoc("influnex_orderEvents", "evt_1", {
      tenantId: "influnex",
      orderId: "ord_1",
      orderCode: "INF-2026-0001",
      previousStatus: "PAYMENT_REVIEW",
      newStatus: "PAID",
      actorId: "admin_1",
      actorRole: "ADMIN",
      reason: "Dekont onaylandı",
      createdAt: "2026-12-09T11:00:00.000Z",
    });

    for (let i = 1; i <= 205; i++) {
      const padded = String(i).padStart(3, "0");
      seedDoc("influnex_adminAuditLogs", `aud_${padded}`, {
        tenantId: "influnex",
        action: `ACTION_${padded}`,
        actorUid: "superadmin_uid",
        createdAt: `2026-12-09T00:${String(Math.floor(i / 60)).padStart(2, "0")}:${String(i % 60).padStart(2, "0")}.000Z`,
      });
    }

    signInAs("superadmin_uid", "ADMIN", { email: "guldanekoc04@gmail.com" });
    const res = await adminWorkspaceGet(
      jsonRequest("/api/v1/admin/workspace")
    );
    expect(res.status).toBe(200);
    const body = (await res.json()) as {
      advertiserProfiles: Record<string, { brandName?: string; companyName?: string; website?: string; privateEmail?: string }>;
      privatePayouts: Record<string, { iban?: string; bankAccountHolder?: string }>;
      proposals: Array<{ id: string }>;
      ledgerEntries: Array<{ id: string }>;
      orderEvents: Array<{ id: string }>;
      auditLogs: Array<{ id: string; action: string }>;
    };

    expect(body.advertiserProfiles.adv_1).toEqual(
      expect.objectContaining({
        brandName: "Noir Parfüm",
        companyName: "Melayra Kozmetik A.Ş.",
        website: "https://noirparfum.example",
        privateEmail: "melayrakozmetik@gmail.com",
      })
    );
    expect(body.privatePayouts.cr_1).toEqual(
      expect.objectContaining({
        iban: "TR330006100519786457841326",
        bankAccountHolder: "Merve Turgut",
      })
    );
    expect(body.proposals.map((p) => p.id)).toEqual(["prp_new", "prp_old"]);
    expect(body.ledgerEntries.map((l) => l.id)).toEqual(["led_new", "led_old"]);
    expect(body.orderEvents.map((e) => e.id)).toEqual(["evt_1"]);
    expect(body.auditLogs).toHaveLength(200);
    expect(body.auditLogs[0]?.action).toBe("ACTION_205");
  });

  it("hides CANCELLED and REFUNDED orders by default but preserves them when includeClosed is true", () => {
    const sampleDocs = [
      {
        id: "ord_paid",
        orderCode: "INF-2026-0010",
        advertiserId: "adv_1",
        creatorId: "cr_1",
        advertiserBrandName: "Marka A",
        creatorUsername: "creatora",
        status: "DISPUTED",
        disputeReason: "Taslak teslim süresini aştı",
        snapshot: { serviceTitle: "Reels Paketi", grossAmountMinorUnits: 300000 },
        createdAt: "2026-12-09T09:00:00.000Z",
      },
      {
        id: "ord_cancelled",
        orderCode: "INF-2026-0011",
        advertiserId: "adv_1",
        creatorId: "cr_1",
        advertiserBrandName: "Marka B",
        creatorUsername: "creatorb",
        status: "CANCELLED",
        snapshot: { serviceTitle: "Story Paketi", grossAmountMinorUnits: 200000 },
        createdAt: "2026-12-09T08:00:00.000Z",
      },
      {
        id: "ord_refunded",
        orderCode: "INF-2026-0012",
        advertiserId: "adv_2",
        creatorId: "cr_2",
        advertiserBrandName: "Marka C",
        creatorUsername: "creatorc",
        status: "REFUNDED",
        payoutTransactionRef: "REF-999",
        snapshot: { serviceTitle: "UGC Paketi", grossAmountMinorUnits: 400000 },
        createdAt: "2026-12-09T07:00:00.000Z",
      },
    ];

    const buyerOrders = normalizeRemoteOrders(sampleDocs);
    expect(buyerOrders.map((o) => o.orderCode)).toEqual(["INF-2026-0010"]);

    const adminOrders = normalizeRemoteOrders(sampleDocs, { includeClosed: true });
    expect(adminOrders.map((o) => o.orderCode)).toEqual([
      "INF-2026-0010",
      "INF-2026-0011",
      "INF-2026-0012",
    ]);
    expect(adminOrders[0]?.rawStatus).toBe("DISPUTED");
    expect(adminOrders[0]?.disputeReason).toBe("Taslak teslim süresini aştı");
    expect(adminOrders[1]?.state).toBe("CANCELLED");
    expect(adminOrders[2]?.state).toBe("REFUNDED");
    expect(adminOrders[2]?.payoutTransactionRef).toBe("REF-999");
  });
});
