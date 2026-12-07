import { describe, expect, it } from "vitest";
import {
  CampaignCreateInputSchema,
  ProposalCreateInputSchema,
} from "@/lib/validators/schemas";
import {
  isIncompleteThousandsDraft,
  MAX_TL_AMOUNT,
  MIN_CAMPAIGN_BUDGET_TL,
  MIN_LISTING_PRICE_TL,
  parseTlAmountInput,
  tlAmountError,
} from "./tlAmountInput";

describe("parseTlAmountInput", () => {
  it.each([
    ["3500", 3500],
    ["1000", 1000],
    ["3.500", 3500],
    ["3,500", 3500],
    ["3 500", 3500],
    ["1.250.000", 1250000],
    ["₺3500 TL", 3500],
    ["3500,50", 3500],
    ["3500.5", 3500],
    ["3.500,75", 3500],
    ["3500,", 3500],
    ["", 0],
    ["abc", 0],
  ])("reads %j as %d TL", (raw, expected) => {
    expect(parseTlAmountInput(raw)).toBe(expected);
  });
});

describe("tlAmountError", () => {
  it("accepts any whole amount inside the allowed range", () => {
    for (const price of [100, 1000, 1999, 3500, 5_000_000]) {
      expect(tlAmountError(price, "Paket fiyatı")).toBeNull();
    }
  });

  it("rejects empty, too low and too high amounts with a labelled message", () => {
    expect(tlAmountError(0, "Paket fiyatı")).toBe(
      "Paket fiyatı en az 100 TL olmalıdır."
    );
    expect(tlAmountError(99, "Teklif fiyatı")).toContain("en az 100 TL");
    expect(tlAmountError(5_000_001, "Paket fiyatı")).toContain(
      "en fazla 5.000.000 TL"
    );
    expect(tlAmountError(Number.NaN, "Paket fiyatı")).not.toBeNull();
  });

  it("applies a custom minimum for campaign budgets", () => {
    expect(
      tlAmountError(499, "Kampanya bütçesi", MIN_CAMPAIGN_BUDGET_TL)
    ).toBe("Kampanya bütçesi en az 500 TL olmalıdır.");
    expect(
      tlAmountError(500, "Kampanya bütçesi", MIN_CAMPAIGN_BUDGET_TL)
    ).toBeNull();
  });

  it("keeps client limits in sync with the server schemas", () => {
    const price = ProposalCreateInputSchema.shape.priceMinorUnits;
    const budget = CampaignCreateInputSchema.shape.budgetMinorUnits;

    expect(price.safeParse(MIN_LISTING_PRICE_TL * 100).success).toBe(true);
    expect(price.safeParse(MIN_LISTING_PRICE_TL * 100 - 1).success).toBe(false);
    expect(price.safeParse(MAX_TL_AMOUNT * 100).success).toBe(true);
    expect(price.safeParse(MAX_TL_AMOUNT * 100 + 1).success).toBe(false);

    expect(budget.safeParse(MIN_CAMPAIGN_BUDGET_TL * 100).success).toBe(true);
    expect(budget.safeParse(MIN_CAMPAIGN_BUDGET_TL * 100 - 1).success).toBe(
      false
    );
    expect(budget.safeParse(MAX_TL_AMOUNT * 100).success).toBe(true);
    expect(budget.safeParse(MAX_TL_AMOUNT * 100 + 1).success).toBe(false);
  });
});

describe("isIncompleteThousandsDraft", () => {
  it("does not treat a half-typed 2.500 as two lira", () => {
    expect(isIncompleteThousandsDraft("2.")).toBe(true);
    expect(isIncompleteThousandsDraft("2.5")).toBe(true);
    expect(isIncompleteThousandsDraft("2.50")).toBe(true);
    expect(isIncompleteThousandsDraft("2.500")).toBe(false);
    expect(isIncompleteThousandsDraft("2500")).toBe(false);
    expect(isIncompleteThousandsDraft("1800")).toBe(false);
    expect(isIncompleteThousandsDraft("3500,50")).toBe(false);
  });

  it("flags an unfinished later group and ignores a kuruş part after it", () => {
    expect(isIncompleteThousandsDraft("1.250.5")).toBe(true);
    expect(isIncompleteThousandsDraft("250.5,7")).toBe(true);
    expect(isIncompleteThousandsDraft("1.250.000")).toBe(false);
  });

  it("does not block a stray trailing separator on a complete amount", () => {
    for (const raw of ["3500,", "3500.", "2.500,", "2.500,5"]) {
      expect(isIncompleteThousandsDraft(raw)).toBe(false);
    }
    expect(parseTlAmountInput("3500.")).toBe(3500);
    expect(parseTlAmountInput("2.500,")).toBe(2500);
  });
});
