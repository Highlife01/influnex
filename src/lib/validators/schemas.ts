import { z } from "zod";
import {
  normalizePhoneNumber,
  PHONE_VALIDATION_ERROR_TR,
} from "../contact/phone";
import { validateTurkishIban } from "../finance/iban";
import { CAMPAIGN_TYPES, ORDER_STATUSES } from "../types/domain";

export const OptionalPhoneSchema = z
  .string()
  .trim()
  .max(32)
  .optional()
  .refine((val) => !val || normalizePhoneNumber(val) !== null, {
    message: PHONE_VALIDATION_ERROR_TR,
  });

export const RequiredPhoneSchema = z
  .string()
  .trim()
  .min(7, PHONE_VALIDATION_ERROR_TR)
  .max(32, PHONE_VALIDATION_ERROR_TR)
  .refine((val) => normalizePhoneNumber(val) !== null, {
    message: PHONE_VALIDATION_ERROR_TR,
  });

export const SupportedPlatformSchema = z.enum([
  "INSTAGRAM",
  "TIKTOK",
  "YOUTUBE",
  "UGC",
]);

/** These links are rendered as clickable anchors, so only real web addresses are accepted. */
export const HttpsUrlSchema = z
  .string()
  .trim()
  .url()
  .max(500)
  .regex(/^https:\/\//i, "Bağlantı https:// ile başlamalıdır.");

export const UserRegistrationSchema = z.object({
  email: z.string().email("Geçerli bir e-posta adresi giriniz.").max(160),
  displayName: z
    .string()
    .trim()
    .min(2, "Ad veya marka adı en az 2 karakter olmalıdır.")
    .max(100),
  role: z.enum(["ADVERTISER", "CREATOR"]),
  phone: OptionalPhoneSchema,
  birthYear: z
    .number()
    .int()
    .min(1930)
    .refine((year) => year <= new Date().getFullYear())
    .optional(),
  acceptedTermsVersion: z.string().min(3),
}).superRefine((data, ctx) => {
  if (data.role === "CREATOR") {
    const currentYear = new Date().getFullYear();
    if (!data.birthYear || currentYear - data.birthYear < 18) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["birthYear"],
        message: "Influencer üyeliği için 18 yaş sınırı zorunludur.",
      });
    }
  }
});

export const CreatorServiceInputSchema = z.object({
  creatorId: z.string().min(3).max(128),
  creatorUsername: z.string().regex(/^[a-z0-9-]+$/).min(3).max(60),
  titleTr: z.string().trim().min(5).max(120),
  titleEn: z.string().trim().min(5).max(120),
  serviceTypeSlug: z.string().regex(/^[a-z0-9-]+$/),
  platform: SupportedPlatformSchema,
  descriptionTr: z.string().trim().min(20).max(1500),
  descriptionEn: z.string().trim().min(20).max(1500),
  /** Minimum 100 TL = 10000 kuruş */
  priceMinorUnits: z.number().int().min(10000).max(500_000_000),
  currency: z.enum(["TRY", "USD", "EUR"]).default("TRY"),
  deliveryDays: z.number().int().min(1).max(60),
  revisionCount: z.number().int().min(0).max(10),
  videoDurationSeconds: z.number().int().min(5).max(3600).optional(),
  postRetentionDays: z.number().int().min(0).max(3650),
  usageRightsTr: z.string().trim().min(5).max(400),
  usageRightsEn: z.string().trim().min(5).max(400),
  paidAdsReuseAllowed: z.boolean(),
  usageDurationDays: z.number().int().min(0).max(3650),
  exclusivityTermsTr: z.string().trim().min(2).max(400),
  isUgcService: z.boolean(),
});

export const CampaignCreateInputSchema = z.object({
  advertiserId: z.string().min(3).max(128),
  title: z.string().trim().min(8).max(140),
  brandName: z.string().trim().min(2).max(100),
  brandWebsite: HttpsUrlSchema.optional(),
  description: z.string().trim().min(30).max(3000),
  productOrService: z.string().trim().min(3).max(200),
  targetCountryCode: z.string().length(2).default("TR"),
  targetCitySlug: z.string().regex(/^[a-z0-9-]+$/).optional(),
  targetAudience: z.string().trim().min(5).max(400),
  requestedPlatforms: z.array(SupportedPlatformSchema).min(1),
  requestedContentType: z.string().trim().min(3).max(120),
  categorySlug: z.string().regex(/^[a-z0-9-]+$/),
  budgetMinorUnits: z.number().int().min(50000).max(500_000_000),
  currency: z.enum(["TRY"]).default("TRY"),
  minFollowers: z.number().int().min(0).max(50_000_000),
  maxFollowers: z.number().int().min(0).max(100_000_000).optional(),
  deliveryDeadline: z.string().min(8),
  applicationDeadline: z.string().min(8),
  requiresProductSampleShipping: z.boolean(),
  usageRights: z.string().trim().min(5).max(500),
  brandRules: z.string().trim().min(5).max(1000),
  campaignType: z.enum(CAMPAIGN_TYPES).default("PAID"),
  fundingModel: z.enum(["PREPAID", "POSTPAID_PER_ORDER"]).optional(),
  distributionMode: z.enum(["MANUAL_PROPOSALS", "FOLLOWER_POOL"]).optional(),
  poolUgcAddonMinorUnits: z.number().int().min(0).max(50_000_000).optional(),
  poolMaxCreatorSharePercent: z.number().int().min(15).max(100).optional(),
  productDetails: z.string().trim().max(500).optional(),
  affiliateCommissionPercent: z.number().min(1).max(60).optional(),
  firmanexCompanyId: z.string().max(120).optional(),
});

export const CampaignDistributeInputSchema = z.object({
  poolBudgetMinorUnits: z
    .number()
    .int()
    .min(10_000, "Dağıtılacak bütçe en az 100 TL olmalıdır.")
    .max(500_000_000)
    .optional(),
  ugcAddonMinorUnits: z
    .number()
    .int()
    .min(0)
    .max(50_000_000)
    .optional(),
  maxCreatorSharePercent: z.number().int().min(15).max(100).optional(),
  deliveryDays: z.number().int().min(1).max(60).optional(),
  acceptedTermsVersion: z.string().trim().min(3).default("v1.1"),
  allocations: z
    .array(
      z.object({
        creatorId: z.string().min(3).max(128),
        includesUgc: z.boolean().default(false),
        proposalId: z.string().min(3).max(128).optional(),
      })
    )
    .min(1, "En az 1 içerik üreticisi seçmelisiniz.")
    .max(30, "Tek seferde en fazla 30 üreticiye dağıtım yapılabilir."),
});

export const ProposalCreateInputSchema = z.object({
  campaignId: z.string().min(3).max(128),
  creatorId: z.string().min(3).max(128),
  creatorUsername: z.string().regex(/^[a-z0-9-]+$/),
  creatorDisplayName: z.string().trim().min(2).max(100),
  priceMinorUnits: z.number().int().min(10000).max(500_000_000),
  deliveryDays: z.number().int().min(1).max(60),
  pitchMessage: z.string().trim().min(20).max(1500),
});

export const OrderCreateInputSchema = z.object({
  sourceType: z.enum(["DIRECT_SERVICE", "CAMPAIGN_PROPOSAL"]),
  advertiserId: z.string().min(3).max(128),
  advertiserBrandName: z.string().trim().min(2).max(120),
  serviceId: z.string().min(3).max(128).optional(),
  proposalId: z.string().min(3).max(128).optional(),
  acceptedTermsVersion: z.string().min(3),
});

export const OrderStateTransitionInputSchema = z.object({
  orderId: z.string().min(3).max(128),
  actorId: z.string().min(3).max(128),
  actorRole: z.enum(["ADVERTISER", "CREATOR", "ADMIN"]),
  targetStatus: z.enum(ORDER_STATUSES),
  reason: z.string().trim().min(3).max(1000),
  receiptFilePath: z.string().max(400).optional(),
  bankTransactionRef: z.string().trim().min(4).max(120).optional(),
  paidAmountMinorUnits: z.number().int().positive().optional(),
  submittedContentUrl: HttpsUrlSchema.optional(),
  publishedPostUrl: HttpsUrlSchema.optional(),
  sponsorDisclosureConfirmed: z.boolean().optional(),
  payoutTransactionRef: z.string().trim().min(4).max(120).optional(),
  idempotencyKey: z.string().min(6).max(160).optional(),
});

export const AiRecommendationQuerySchema = z.object({
  query: z.string().trim().min(8).max(500),
  locale: z.enum(["tr", "en"]).default("tr"),
  maxResults: z.number().int().min(1).max(12).default(6),
});

export const AiCampaignDraftInputSchema = z.object({
  brandName: z.string().trim().min(2).max(100),
  brandWebsite: z.string().url(),
  productDescription: z.string().trim().min(15).max(1500),
  budgetMinorUnits: z.number().int().min(50000).max(500_000_000),
  targetCitySlug: z.string().optional(),
  locale: z.enum(["tr", "en"]).default("tr"),
});

export const CampaignFundingActionSchema = z.discriminatedUnion("action", [
  z.object({
    action: z.literal("SUBMIT_FUNDING_REF"),
    bankTransactionRef: z
      .string()
      .trim()
      .min(4, "Banka dekont / FAST referans numarası en az 4 karakter olmalıdır.")
      .max(120),
    senderIban: z
      .string()
      .trim()
      .superRefine((val, ctx) => {
        const res = validateTurkishIban(val);
        if (!res.ok) {
          ctx.addIssue({ code: z.ZodIssueCode.custom, message: res.error });
        }
      }),
    senderName: z
      .string()
      .trim()
      .min(2, "Gönderici hesap sahibi / firma unvanı en az 2 karakter olmalıdır.")
      .max(120),
  }),
  z.object({
    action: z.literal("SWITCH_TO_POSTPAID"),
  }),
  z.object({
    action: z.literal("UPGRADE_TO_PREPAID"),
  }),
  z.object({
    action: z.literal("APPROVE_FUNDING"),
    receivedAmountMinorUnits: z.number().int().positive().optional(),
  }),
  z.object({
    action: z.literal("REJECT_FUNDING"),
    reason: z
      .string()
      .trim()
      .min(4, "Lütfen en az 4 karakterlik ret açıklaması yazın.")
      .max(500),
  }),
  z.object({
    action: z.literal("CLOSE_AND_REQUEST_REFUND"),
    reason: z.string().trim().max(500).optional(),
  }),
  z.object({
    action: z.literal("COMPLETE_BUDGET_REFUND"),
    refundBankTransactionRef: z
      .string()
      .trim()
      .min(4, "İade banka işlem referansı en az 4 karakter olmalıdır.")
      .max(120),
    notes: z.string().trim().max(500).optional(),
  }),
]);

export const CreatorPayoutInfoSchema = z
  .object({
    bankAccountHolder: z
      .string()
      .trim()
      .min(3, "Hesap sahibi adı veya şirket unvanı en az 3 karakter olmalıdır.")
      .max(120),
    bankName: z
      .string()
      .trim()
      .min(2, "Lütfen banka adını belirtin.")
      .max(80),
    iban: z
      .string()
      .trim()
      .superRefine((val, ctx) => {
        const res = validateTurkishIban(val);
        if (!res.ok) {
          ctx.addIssue({
            code: z.ZodIssueCode.custom,
            message: res.error,
          });
        }
      }),
    taxStatus: z.enum(["INDIVIDUAL_WITHHOLDING", "COMPANY_INVOICE"]),
    taxOffice: z.string().trim().max(80).optional().or(z.literal("")),
    taxNumber: z.string().trim().max(20).optional().or(z.literal("")),
  })
  .superRefine((data, ctx) => {
    if (data.taxStatus === "COMPANY_INVOICE") {
      if (!data.taxOffice || data.taxOffice.trim().length < 2) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ["taxOffice"],
          message: "Şirket / şahıs firması için vergi dairesi zorunludur.",
        });
      }
      const digits = (data.taxNumber || "").replace(/\D/g, "");
      if (digits.length !== 10 && digits.length !== 11) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ["taxNumber"],
          message: "Vergi / TCKN numarası 10 veya 11 haneli olmalıdır.",
        });
      }
    }
  });
