import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("@/lib/firebase/admin", async () => {
  const { fakeAuth, fakeFirestore } = await import("./helpers/fakeAdmin");
  return {
    FirebaseAdminConfigurationError: class FirebaseAdminConfigurationError extends Error {},
    getInfluNexAdminServices: () => ({ auth: fakeAuth, firestore: fakeFirestore }),
  };
});

import { GET as getBankDetails } from "@/app/api/v1/payments/bank-details/route";
import { getCompanyBankTransferInfo } from "@/lib/finance/bankTransferConfig";
import {
  formatIbanDisplay,
  maskIban,
  validateTurkishIban,
} from "@/lib/finance/iban";
import { jsonRequest, resetFakeAdmin, signInAs } from "./helpers/fakeAdmin";

// Official valid Turkish IBAN sample (mod-97 = 1): TR330006100519786457841326
const VALID_TR_IBAN = "TR330006100519786457841326";

describe("Turkish IBAN validation and bank transfer config", () => {
  beforeEach(() => {
    resetFakeAdmin();
  });

  it("accepts a valid TR IBAN with spaces/lowercase and formats/masks it cleanly", () => {
    const res = validateTurkishIban("tr33 0006 1005 1978 6457 8413 26");
    expect(res.ok).toBe(true);
    if (res.ok) {
      expect(res.iban).toBe(VALID_TR_IBAN);
      expect(res.formatted).toBe("TR33 0006 1005 1978 6457 8413 26");
    }
    expect(formatIbanDisplay(VALID_TR_IBAN)).toBe(
      "TR33 0006 1005 1978 6457 8413 26"
    );
    expect(maskIban(VALID_TR_IBAN)).toBe("TR33 **** **** **** **** 1326");
  });

  it("rejects non-TR IBANs, wrong lengths, and failed mod-97 checksums", () => {
    expect(validateTurkishIban("DE89370400440532013000").ok).toBe(false);
    expect(validateTurkishIban("TR3300061005197864578413").ok).toBe(false);
    expect(validateTurkishIban("TR330006100519786457841327").ok).toBe(false);
  });

  it("hides IBAN and reports unconfigured when BANK_TRANSFER_LIVE_ENABLED is not true or IBAN is invalid", () => {
    const disabled = getCompanyBankTransferInfo({
      BANK_TRANSFER_LIVE_ENABLED: "false",
      COMPANY_LEGAL_TITLE: "InfluNex Teknoloji A.Ş.",
      COMPANY_BANK_NAME: "Ziraat Bankası",
      COMPANY_BANK_IBAN: VALID_TR_IBAN,
    });
    expect(disabled.configured).toBe(false);
    expect(disabled.iban).toBe("");

    const badIban = getCompanyBankTransferInfo({
      BANK_TRANSFER_LIVE_ENABLED: "true",
      COMPANY_LEGAL_TITLE: "InfluNex Teknoloji A.Ş.",
      COMPANY_BANK_NAME: "Ziraat Bankası",
      COMPANY_BANK_IBAN: "TR000000000000000000000000",
    });
    expect(badIban.configured).toBe(false);
  });

  it("returns full bank details when live transfer is enabled with valid company info", () => {
    const live = getCompanyBankTransferInfo({
      BANK_TRANSFER_LIVE_ENABLED: "true",
      COMPANY_LEGAL_TITLE: "InfluNex Teknoloji A.Ş.",
      COMPANY_BANK_NAME: "Ziraat Bankası",
      COMPANY_BANK_IBAN: VALID_TR_IBAN,
    });
    expect(live).toMatchObject({
      liveEnabled: true,
      configured: true,
      legalTitle: "InfluNex Teknoloji A.Ş.",
      bankName: "Ziraat Bankası",
      iban: VALID_TR_IBAN,
      formattedIban: "TR33 0006 1005 1978 6457 8413 26",
    });
  });

  it("requires authentication on GET /api/v1/payments/bank-details", async () => {
    const unauth = await getBankDetails(
      new Request("https://www.influnex.com.tr/api/v1/payments/bank-details")
    );
    expect(unauth.status).toBe(401);

    signInAs("adv_1", "ADVERTISER");
    const authed = await getBankDetails(jsonRequest("/api/v1/payments/bank-details"));
    expect(authed.status).toBe(200);
    const body = (await authed.json()) as { configured: boolean };
    expect(typeof body.configured).toBe("boolean");
  });
});
