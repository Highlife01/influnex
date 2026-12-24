import { describe, expect, it } from "vitest";
import {
  resolvePostAuthPath,
  safeAdvertiserReturnPath,
  withReturnPath,
} from "@/lib/auth/returnPath";
import {
  CAMPAIGN_PACKS,
  campaignPackHref,
  findCampaignPack,
} from "@/lib/campaigns/campaignPacks";
import {
  campaignUsageRights,
  fixedProductShipping,
} from "@/lib/campaigns/campaignTerms";

const PANEL = "/tr/reklamveren/panel";

describe("return to the chosen pack after sign-in", () => {
  it("round-trips every pack link through the sign-in page", () => {
    for (const pack of CAMPAIGN_PACKS) {
      const link = campaignPackHref(pack, "tr");
      const signIn = new URL(
        withReturnPath("/tr/kayit?role=ADVERTISER", link),
        "https://example.com"
      );
      expect(signIn.searchParams.get("role")).toBe("ADVERTISER");
      const returnPath = safeAdvertiserReturnPath(
        signIn.searchParams.get("next"),
        "tr"
      );
      expect(resolvePostAuthPath(PANEL, returnPath, "tr")).toBe(link);
    }
  });

  it.each([
    "https://evil.example/tr/reklamveren/panel?preset=pack-10",
    "//evil.example/tr/reklamveren/panel?preset=pack-10",
    "/\\evil.example/tr/reklamveren/panel?preset=pack-10",
    "javascript:alert(1)",
    "/tr/yonetim?tab=orders",
    "/tr/reklamveren/panel/../../yonetim?x=1",
    "/en/reklamveren/panel?preset=pack-10",
    PANEL,
    ["/tr/reklamveren/panel?preset=pack-10"],
    undefined,
  ])("ignores %s", (next) => {
    expect(safeAdvertiserReturnPath(next, "tr")).toBeNull();
  });

  it("does not send creators or admins to the advertiser panel", () => {
    const returnPath = `${PANEL}?preset=pack-10`;
    for (const own of ["/tr/yayinci/panel", "/tr/yonetim"]) {
      expect(resolvePostAuthPath(own, returnPath, "tr")).toBe(own);
    }
  });
});

describe("campaign terms", () => {
  it("grants paid ad usage only when the video is delivered to the brand", () => {
    expect(campaignUsageRights("UGC", "UGC")).toContain("ücretli dijital reklam");
    expect(campaignUsageRights("PAID", "UGC")).toContain("ücretli dijital reklam");
    expect(campaignUsageRights("PAID", "INSTAGRAM")).not.toContain("ücretli");
  });

  it("settles shipping by type and leaves the rest to the brand", () => {
    expect(fixedProductShipping("PRODUCT")).toBe(true);
    expect(fixedProductShipping("HYBRID")).toBe(true);
    expect(fixedProductShipping("EXPERIENCE")).toBe(false);
    expect(fixedProductShipping("PAID")).toBeNull();
    expect(findCampaignPack("mekan-5")?.shipsProduct).toBe(false);
  });
});
