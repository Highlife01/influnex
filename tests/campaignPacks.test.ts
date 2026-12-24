import { describe, expect, it } from "vitest";
import {
  CAMPAIGN_PACKS,
  campaignPackBrief,
  campaignPackHref,
  campaignPackTotalTl,
  findCampaignPack,
} from "@/lib/campaigns/campaignPacks";
import { INITIAL_CATEGORIES } from "@/lib/data/catalog";
import {
  MIN_CAMPAIGN_BUDGET_TL,
  MIN_LISTING_PRICE_TL,
  tlAmountError,
} from "@/lib/finance/tlAmountInput";

describe("campaign packs", () => {
  it("keeps the 10-creator example at 10 x 3.000 = 30.000 TL", () => {
    const pack = findCampaignPack("pack-10");
    expect(pack && campaignPackTotalTl(pack)).toBe(30_000);
  });

  it("has unique ids and resolves each pack from its own link", () => {
    expect(new Set(CAMPAIGN_PACKS.map((p) => p.id)).size).toBe(
      CAMPAIGN_PACKS.length
    );
    for (const pack of CAMPAIGN_PACKS) {
      const url = new URL(campaignPackHref(pack, "tr"), "https://example.com");
      expect(findCampaignPack(url.searchParams.get("preset"))).toBe(pack);
      expect(url.searchParams.get("funding")).toBe("PREPAID");
    }
    expect(findCampaignPack("custom")).toBeUndefined();
    expect(findCampaignPack(null)).toBeUndefined();
  });

  it.each(CAMPAIGN_PACKS.map((pack) => [pack.id, pack] as const))(
    "%s stays within platform limits",
    (_id, pack) => {
      expect(
        tlAmountError(
          campaignPackTotalTl(pack),
          "Kampanya bütçesi",
          MIN_CAMPAIGN_BUDGET_TL
        )
      ).toBeFalsy();
      expect(pack.perCreatorTl).toBeGreaterThanOrEqual(MIN_LISTING_PRICE_TL);
      // The panel stores the brief in `productOrService`, which is cut at 190 characters.
      expect(campaignPackBrief(pack).length).toBeLessThanOrEqual(190);
      if (pack.categorySlug) {
        expect(INITIAL_CATEGORIES.map((c) => c.slugTr)).toContain(
          pack.categorySlug
        );
      }
    }
  );
});
