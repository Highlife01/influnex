import type { CampaignType } from "@/lib/types/domain";

export const ORGANIC_USAGE_RIGHTS_TR =
  "30 gün organik marka kanalı ve dijital paylaşım hakkı";
export const UGC_USAGE_RIGHTS_TR =
  "Teslim edilen videoyu marka hesaplarında ve ücretli dijital reklamlarda 30 gün kullanım hakkı";

/** Stored on the campaign and copied into the contract of every order created from it. */
export function campaignUsageRights(
  campaignType: CampaignType,
  platform: string
): string {
  return campaignType === "UGC" || platform === "UGC"
    ? UGC_USAGE_RIGHTS_TR
    : ORGANIC_USAGE_RIGHTS_TR;
}

/** `null` means the campaign type does not settle it, so the brand chooses in the form. */
export function fixedProductShipping(campaignType: CampaignType): boolean | null {
  if (campaignType === "PRODUCT" || campaignType === "HYBRID") return true;
  if (campaignType === "EXPERIENCE") return false;
  return null;
}
