import type { CampaignType } from "@/lib/types/domain";

/**
 * Prepaid starter packs, shared by the homepage cards and the advertiser panel prefill.
 * The per-creator amount is an example split of the budget, not a price imposed on creators:
 * the brand still approves each proposal at the amount the creator asked for.
 */
export interface CampaignPack {
  id: string;
  creatorCount: number;
  perCreatorTl: number;
  /** Cash formats only: barter campaigns (PRODUCT, EXPERIENCE) cannot be prepaid. */
  campaignType: Exclude<CampaignType, "PRODUCT" | "EXPERIENCE">;
  platform: "INSTAGRAM" | "TIKTOK" | "YOUTUBE" | "UGC";
  categorySlug?: string;
  /** `false` when creators visit the brand instead of receiving a product. */
  shipsProduct?: boolean;
  titleTr: string;
  titleEn: string;
  badgeTr: string;
  badgeEn: string;
  descTr: string;
  descEn: string;
  briefTr: string;
}

export const CAMPAIGN_PACKS: readonly CampaignPack[] = [
  {
    id: "ugc-3",
    creatorCount: 3,
    perCreatorTl: 2000,
    campaignType: "UGC",
    platform: "UGC",
    titleTr: "3 Üreticili UGC Video Paketi",
    titleEn: "3-Creator UGC Video Pack",
    badgeTr: "UGC",
    badgeEn: "UGC",
    descTr:
      "3 farklı içerik üreticisinden reklam kullanım haklı dikey 9:16 ürün videosu.",
    descEn:
      "3 vertical 9:16 product videos from distinct creators with paid ads usage.",
    briefTr:
      "3 farklı UGC üreticisinden reklam kullanım haklı dikey 9:16 ürün deneyim videosu.",
  },
  {
    id: "launch-5",
    creatorCount: 5,
    perCreatorTl: 3000,
    campaignType: "PAID",
    platform: "INSTAGRAM",
    titleTr: "5 Influencer Lansman Dalgası",
    titleEn: "5-Creator Launch Wave",
    badgeTr: "Lansman",
    badgeEn: "Launch",
    descTr:
      "Yeni ürününüzü aynı dönemde 5 yayıncının Reels ve hikâye paylaşımıyla duyurun.",
    descEn:
      "Announce a new product with Reels and Stories from 5 creators in the same period.",
    briefTr:
      "5 içerik üreticisi ile eş zamanlı Instagram Reels ve hikâye ürün lansman dalgası.",
  },
  {
    id: "pack-10",
    creatorCount: 10,
    perCreatorTl: 3000,
    campaignType: "PAID",
    platform: "INSTAGRAM",
    titleTr: "10 Kişilik Reklam Paketi",
    titleEn: "10-Creator Ad Pack",
    badgeTr: "Çoklu Yayıncı",
    badgeEn: "Multi-creator",
    descTr:
      "Tek havale, tek kilitli bütçe, 10 yayıncı. İş bitince herkes kendi payını alır.",
    descEn:
      "One transfer, one locked budget, 10 creators. Each is paid their share on completion.",
    briefTr:
      "10 içerik üreticisi ile Instagram Reels ve hikâye reklam paketi.",
  },
  {
    id: "tiktok-8",
    creatorCount: 8,
    perCreatorTl: 2500,
    campaignType: "PAID",
    platform: "TIKTOK",
    titleTr: "8 Kişilik TikTok Paketi",
    titleEn: "8-Creator TikTok Pack",
    badgeTr: "TikTok",
    badgeEn: "TikTok",
    descTr:
      "8 yayıncı aynı ürünü kendi üslubuyla anlatır; tek kampanyada 8 farklı TikTok videosu.",
    descEn:
      "8 creators present the same product in their own style: 8 TikTok videos in one campaign.",
    briefTr:
      "8 içerik üreticisinden, ürünü kendi üslubuyla anlatan TikTok tanıtım videosu.",
  },
  {
    id: "ugc-10",
    creatorCount: 10,
    perCreatorTl: 2000,
    campaignType: "UGC",
    platform: "UGC",
    titleTr: "10 Videoluk UGC Reklam Seti",
    titleEn: "10-Video UGC Ad Set",
    badgeTr: "Reklam Testi",
    badgeEn: "Ad testing",
    descTr:
      "10 üreticiden 10 farklı dikey video. Hangi anlatımın işe yaradığını karşılaştırın.",
    descEn:
      "10 vertical videos from 10 creators, so you can compare which angle works.",
    briefTr:
      "10 farklı UGC üreticisinden, her biri farklı açılış ve anlatımla dikey 9:16 ürün videosu.",
  },
  {
    id: "youtube-3",
    creatorCount: 3,
    perCreatorTl: 10000,
    campaignType: "PAID",
    platform: "YOUTUBE",
    titleTr: "3 Kanallı YouTube İnceleme Paketi",
    titleEn: "3-Channel YouTube Review Pack",
    badgeTr: "YouTube",
    badgeEn: "YouTube",
    descTr:
      "Anlatılması gereken ürünler için 3 kanalda ayrıntılı inceleme veya video içi tanıtım.",
    descEn:
      "Detailed reviews or in-video integrations on 3 channels for products that need explaining.",
    briefTr:
      "3 YouTube kanalında ayrıntılı ürün incelemesi veya video içi tanıtım.",
  },
  {
    id: "mekan-5",
    creatorCount: 5,
    perCreatorTl: 2000,
    campaignType: "PAID",
    platform: "INSTAGRAM",
    categorySlug: "kafe-ve-restoran",
    shipsProduct: false,
    titleTr: "5 Kişilik Kafe & Restoran Paketi",
    titleEn: "5-Creator Café & Restaurant Pack",
    badgeTr: "Yerel İşletme",
    badgeEn: "Local business",
    descTr:
      "5 yayıncı mekânınızı ziyaret eder, menüyü ve ortamı Reels ve hikâye ile tanıtır.",
    descEn:
      "5 creators visit your venue and show the menu and atmosphere in Reels and Stories.",
    briefTr:
      "5 içerik üreticisi mekânı ziyaret edip menüyü ve ortamı Instagram Reels ve hikâye ile tanıtacak.",
  },
  {
    id: "pack-20",
    creatorCount: 20,
    perCreatorTl: 2500,
    campaignType: "PAID",
    platform: "INSTAGRAM",
    titleTr: "20 Kişilik Yaygın Tanıtım Paketi",
    titleEn: "20-Creator Wide Reach Pack",
    badgeTr: "Geniş Kampanya",
    badgeEn: "Large campaign",
    descTr:
      "Sezon, indirim veya açılış dönemi için 20 yayıncıyı tek bütçeden yönetin.",
    descEn:
      "Run 20 creators from a single budget for a season, sale or opening.",
    briefTr:
      "20 içerik üreticisi ile aynı dönemde Instagram Reels ve hikâye tanıtım kampanyası.",
  },
];

export function campaignPackTotalTl(pack: CampaignPack): number {
  return pack.creatorCount * pack.perCreatorTl;
}

export function findCampaignPack(id: string | null): CampaignPack | undefined {
  return CAMPAIGN_PACKS.find((pack) => pack.id === id);
}

/** Brief text placed in the advertiser form, including the example split. */
export function campaignPackBrief(pack: CampaignPack): string {
  const perCreator = pack.perCreatorTl.toLocaleString("tr-TR");
  return `${pack.briefTr} Örnek dağılım: ${pack.creatorCount} kişi, kişi başı ${perCreator} TL.`;
}

export function campaignPackHref(pack: CampaignPack, locale: "tr" | "en"): string {
  return `/${locale}/reklamveren/panel?preset=${pack.id}&funding=PREPAID`;
}
