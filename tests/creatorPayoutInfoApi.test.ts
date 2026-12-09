import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("@/lib/firebase/admin", async () => {
  const { fakeAuth, fakeFirestore } = await import("./helpers/fakeAdmin");
  return {
    FirebaseAdminConfigurationError: class FirebaseAdminConfigurationError extends Error {},
    getInfluNexAdminServices: () => ({ auth: fakeAuth, firestore: fakeFirestore }),
  };
});

import { GET as adminWorkspaceGet } from "@/app/api/v1/admin/workspace/route";
import {
  GET as getPayoutInfo,
  POST as savePayoutInfo,
} from "@/app/api/v1/creators/payout-info/route";
import { resetApiRateLimitBuckets } from "@/lib/security/apiGuard";
import {
  jsonRequest,
  listDocs,
  readDoc,
  resetFakeAdmin,
  seedDoc,
  signInAs,
} from "./helpers/fakeAdmin";

const VALID_TR_IBAN = "TR330006100519786457841326";

describe("Creator private payout IBAN & tax status API", () => {
  beforeEach(() => {
    resetFakeAdmin();
    resetApiRateLimitBuckets();
  });

  it("rejects advertisers and invalid TR IBAN checksums", async () => {
    signInAs("adv_1", "ADVERTISER");
    const forbidden = await savePayoutInfo(
      jsonRequest("/api/v1/creators/payout-info", {
        bankAccountHolder: "Marka Hesabı",
        bankName: "Ziraat Bankası",
        iban: VALID_TR_IBAN,
        taxStatus: "INDIVIDUAL_WITHHOLDING",
      })
    );
    expect(forbidden.status).toBe(403);

    signInAs("cr_1", "CREATOR");
    const badIban = await savePayoutInfo(
      jsonRequest("/api/v1/creators/payout-info", {
        bankAccountHolder: "Ayşe Demir",
        bankName: "Ziraat Bankası",
        iban: "TR330006100519786457841327",
        taxStatus: "INDIVIDUAL_WITHHOLDING",
      })
    );
    expect(badIban.status).toBe(400);
  });

  it("requires tax office and 10-11 digit tax/TCKN number when COMPANY_INVOICE is selected", async () => {
    signInAs("cr_1", "CREATOR");
    const missingTax = await savePayoutInfo(
      jsonRequest("/api/v1/creators/payout-info", {
        bankAccountHolder: "Ayşe Medya Ltd.",
        bankName: "Garanti BBVA",
        iban: VALID_TR_IBAN,
        taxStatus: "COMPANY_INVOICE",
      })
    );
    expect(missingTax.status).toBe(400);
  });

  it("stores payout IBAN only in influnex_privateCreatorProfiles, masks audit log IBAN, and exposes it to owner & admin", async () => {
    seedDoc("influnex_publicCreatorProfiles", "cr_1", {
      id: "cr_1",
      tenantId: "influnex",
      username: "aysedemir",
      displayName: "Ayşe Demir",
      status: "APPROVED",
    });

    signInAs("cr_1", "CREATOR");
    const saveRes = await savePayoutInfo(
      jsonRequest("/api/v1/creators/payout-info", {
        bankAccountHolder: "Ayşe Demir",
        bankName: "Ziraat Bankası",
        iban: "tr33 0006 1005 1978 6457 8413 26",
        taxStatus: "INDIVIDUAL_WITHHOLDING",
      })
    );
    expect(saveRes.status).toBe(200);

    const priv = readDoc("influnex_privateCreatorProfiles", "cr_1");
    expect(priv).toMatchObject({
      creatorId: "cr_1",
      tenantId: "influnex",
      iban: VALID_TR_IBAN,
      bankName: "Ziraat Bankası",
      bankAccountHolder: "Ayşe Demir",
      taxStatus: "INDIVIDUAL_WITHHOLDING",
    });

    // Public creator document must never receive IBAN/tax fields
    const pub = readDoc("influnex_publicCreatorProfiles", "cr_1");
    expect(pub?.iban).toBeUndefined();
    expect(pub?.bankAccountHolder).toBeUndefined();
    expect(pub?.taxStatus).toBeUndefined();

    // Audit log must mask the IBAN
    const logs = listDocs("influnex_adminAuditLogs");
    expect(JSON.stringify(logs)).not.toContain(VALID_TR_IBAN);

    // Creator can read their own payout info
    signInAs("cr_1", "CREATOR");
    const getRes = await getPayoutInfo(
      jsonRequest("/api/v1/creators/payout-info")
    );
    expect(getRes.status).toBe(200);
    const getBody = (await getRes.json()) as { iban: string; taxStatus: string };
    expect(getBody.iban).toBe(VALID_TR_IBAN);
    expect(getBody.taxStatus).toBe("INDIVIDUAL_WITHHOLDING");

    // Admin workspace exposes privatePayouts to Superadmin
    signInAs("admin_1", "ADMIN");
    const adminRes = await adminWorkspaceGet(
      jsonRequest("/api/v1/admin/workspace")
    );
    expect(adminRes.status).toBe(200);
    const adminBody = (await adminRes.json()) as {
      privatePayouts?: Record<string, { iban: string; taxStatus: string }>;
    };
    expect(adminBody.privatePayouts?.cr_1?.iban).toBe(VALID_TR_IBAN);
    expect(adminBody.privatePayouts?.cr_1?.taxStatus).toBe(
      "INDIVIDUAL_WITHHOLDING"
    );
  });
});
