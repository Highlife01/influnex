import { evaluateBankTransferAmount } from "@/lib/finance/commission";
import { validateTurkishIban } from "@/lib/finance/iban";
import { getInfluNexAdminServices } from "@/lib/firebase/admin";
import { INFLUNEX_TENANT_ID } from "@/lib/firebase/isolation";
import { isOwnedReceiptPath } from "@/lib/payments/receiptPath";
import {
  assertReceiptFileExists,
  ReceiptStorageError,
} from "@/lib/payments/receiptStorage";
import {
  allocateNextCampaignCode,
  buildBankRefLockId,
  checkDuplicateBankRefInFirestore,
  OrderConflictError,
  OrderPersistenceError,
} from "@/lib/orders/repository";
import type {
  CampaignDistributionMode,
  CampaignFundingModel,
  CampaignRecord,
  CampaignType,
  FinancialLedgerEntry,
  UserRole,
} from "@/lib/types/domain";

export type CampaignFundingActionPayload =
  | {
      action: "SUBMIT_FUNDING_REF";
      bankTransactionRef: string;
      senderIban: string;
      senderName: string;
      receiptFilePath: string;
    }
  | { action: "SWITCH_TO_POSTPAID" }
  | { action: "UPGRADE_TO_PREPAID" }
  | { action: "APPROVE_FUNDING"; receivedAmountMinorUnits?: number }
  | { action: "REJECT_FUNDING"; reason: string }
  | { action: "CLOSE_AND_REQUEST_REFUND"; reason?: string }
  | {
      action: "COMPLETE_BUDGET_REFUND";
      refundBankTransactionRef: string;
      notes?: string;
    };

export class CampaignFundingValidationError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "CampaignFundingValidationError";
  }
}

export class CampaignFundingForbiddenError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "CampaignFundingForbiddenError";
  }
}

export class CampaignNotFoundError extends Error {
  constructor() {
    super("CAMPAIGN_NOT_FOUND");
    this.name = "CampaignNotFoundError";
  }
}

export function isNonCashCampaignType(campaignType?: CampaignType): boolean {
  return campaignType === "PRODUCT" || campaignType === "EXPERIENCE";
}

/**
 * Determines initial funding state for newly created campaigns.
 * Non-cash barter campaigns (PRODUCT / EXPERIENCE) never hold prepaid cash.
 */
export function resolveInitialCampaignFunding(params: {
  campaignType?: CampaignType;
  requestedFundingModel?: "PREPAID" | "POSTPAID_PER_ORDER";
  requestedDistributionMode?: CampaignDistributionMode;
}): {
  fundingModel: CampaignFundingModel;
  distributionMode: CampaignDistributionMode;
  status: CampaignRecord["status"];
  fundingStatus?: CampaignRecord["fundingStatus"];
  fundedAmountMinorUnits?: number;
  allocatedAmountMinorUnits?: number;
  remainingAmountMinorUnits?: number;
  refundedAmountMinorUnits?: number;
} {
  const wantPool = params.requestedDistributionMode === "FOLLOWER_POOL";
  if (isNonCashCampaignType(params.campaignType)) {
    if (params.requestedFundingModel === "PREPAID" || wantPool) {
      throw new CampaignFundingValidationError(
        "Ürün veya deneyim takaslı kampanyalarda ön ödemeli nakit havale veya bütçe havuzu dağıtımı kullanılmaz."
      );
    }
    return {
      fundingModel: "NON_CASH_BARTER",
      distributionMode: "MANUAL_PROPOSALS",
      status: "OPEN",
    };
  }

  if (wantPool && params.requestedFundingModel !== "PREPAID") {
    throw new CampaignFundingValidationError(
      "Takipçi sayısına göre bütçe dağıtımı yalnızca Ön Ödemeli Garantili Bütçe (PREPAID) modelinde kullanılabilir."
    );
  }

  if (params.requestedFundingModel === "PREPAID") {
    return {
      fundingModel: "PREPAID",
      distributionMode: wantPool ? "FOLLOWER_POOL" : "MANUAL_PROPOSALS",
      fundingStatus: "PAYMENT_PENDING",
      status: "IN_REVIEW",
      fundedAmountMinorUnits: 0,
      allocatedAmountMinorUnits: 0,
      remainingAmountMinorUnits: 0,
      refundedAmountMinorUnits: 0,
    };
  }

  return {
    fundingModel: "POSTPAID_PER_ORDER",
    distributionMode: "MANUAL_PROPOSALS",
    status: "OPEN",
  };
}

function sanitizeLedgerId(raw: string): string {
  return raw.replace(/[^a-zA-Z0-9_-]/g, "_").slice(0, 120);
}

function buildLedgerDoc(
  entry: Omit<FinancialLedgerEntry, "id" | "tenantId">
): FinancialLedgerEntry {
  return {
    ...entry,
    id: sanitizeLedgerId(entry.idempotencyKey),
    tenantId: INFLUNEX_TENANT_ID,
  };
}

export async function applyCampaignFundingAction(params: {
  campaignId: string;
  actorUid: string;
  actorRole: UserRole;
  input: CampaignFundingActionPayload;
}): Promise<{ campaign: CampaignRecord }> {
  const db = getInfluNexAdminServices().firestore;
  const campaignRef = db
    .collection("influnex_campaigns")
    .doc(params.campaignId);
  const preSnap = await campaignRef.get();
  if (!preSnap.exists) {
    throw new CampaignNotFoundError();
  }
  const preData = (preSnap.data() || {}) as Partial<CampaignRecord>;
  if (preData.tenantId && preData.tenantId !== INFLUNEX_TENANT_ID) {
    throw new CampaignNotFoundError();
  }

  const isAdmin = params.actorRole === "ADMIN";
  const isOwner = preData.advertiserId === params.actorUid;
  if (!isAdmin && !isOwner) {
    throw new CampaignFundingForbiddenError("IDOR_FORBIDDEN_CAMPAIGN_ACCESS");
  }

  const adminOnlyActions = new Set([
    "APPROVE_FUNDING",
    "REJECT_FUNDING",
    "COMPLETE_BUDGET_REFUND",
  ]);
  if (adminOnlyActions.has(params.input.action) && !isAdmin) {
    throw new CampaignFundingForbiddenError(
      "Bu kampanya finans işlemi yalnızca Süperadmin tarafından onaylanabilir."
    );
  }

  const now = new Date().toISOString();
  const input = params.input;

  if (input.action === "SUBMIT_FUNDING_REF") {
    const cleanRef = input.bankTransactionRef.trim().toUpperCase();
    const ibanCheck = validateTurkishIban(input.senderIban);
    if (!ibanCheck.ok) {
      throw new CampaignFundingValidationError(ibanCheck.error);
    }
    if (
      await checkDuplicateBankRefInFirestore(cleanRef, undefined, params.campaignId)
    ) {
      throw new OrderConflictError(
        `"${cleanRef}" banka işlem referansı başka bir sipariş veya kampanyada kullanılmış.`
      );
    }

    const receiptPath = input.receiptFilePath.trim();
    const campaignOwnerId = String(preData.advertiserId || "");
    if (!isOwnedReceiptPath(receiptPath, campaignOwnerId, params.campaignId)) {
      throw new CampaignFundingValidationError(
        "Kampanya bütçesi için bu kampanyaya ait dekont dosyası yüklenmelidir."
      );
    }
    try {
      await assertReceiptFileExists(receiptPath);
    } catch (error) {
      if (error instanceof ReceiptStorageError) {
        throw new OrderPersistenceError(error);
      }
      throw new CampaignFundingValidationError(
        error instanceof Error
          ? error.message
          : "Yüklenen dekont dosyası bulunamadı."
      );
    }

    const lockRef = db
      .collection("influnex_bankRefs")
      .doc(buildBankRefLockId(cleanRef));
    const paymentRecordRef = db
      .collection("influnex_paymentRecords")
      .doc(sanitizeLedgerId(`pay_cmp_${params.campaignId}`));

    const updated = await db.runTransaction(async (tx) => {
      const [snap, lockSnap] = await Promise.all([
        tx.get(campaignRef),
        tx.get(lockRef),
      ]);
      if (!snap.exists) throw new CampaignNotFoundError();
      const cmp = snap.data() as CampaignRecord;
      if (cmp.fundingModel !== "PREPAID") {
        throw new OrderConflictError(
          "Bu kampanya ön ödemeli bütçe modelinde değil."
        );
      }
      const lockData = (lockSnap.data() || {}) as {
        active?: unknown;
        ownerId?: unknown;
      };
      if (
        lockSnap.exists &&
        lockData.active === true &&
        lockData.ownerId !== params.campaignId
      ) {
        throw new OrderConflictError(
          `"${cleanRef}" banka işlem referansı başka bir sipariş veya kampanyada kullanılmış.`
        );
      }
      const awaiting =
        cmp.fundingStatus === "PAYMENT_PENDING" ||
        (cmp.fundingStatus === "PAYMENT_REVIEW" &&
          !cmp.fundingBankTransactionRef);
      if (!awaiting) {
        throw new OrderConflictError(
          "Bu kampanya için ödeme bildirimi zaten yapılmış veya onaylanmış."
        );
      }
      const next: CampaignRecord = {
        ...cmp,
        fundingStatus: "PAYMENT_REVIEW",
        fundingBankTransactionRef: cleanRef,
        fundingReceiptFilePath: receiptPath,
        fundingSenderIban: ibanCheck.iban,
        fundingSenderName: input.senderName.trim(),
        fundingRejectedReason: "",
        updatedAt: now,
      };
      tx.set(
        lockRef,
        {
          id: buildBankRefLockId(cleanRef),
          tenantId: INFLUNEX_TENANT_ID,
          bankRef: cleanRef,
          ownerType: "CAMPAIGN",
          ownerId: params.campaignId,
          active: true,
          updatedAt: now,
        },
        { merge: true }
      );
      tx.set(
        paymentRecordRef,
        {
          id: sanitizeLedgerId(`pay_cmp_${params.campaignId}`),
          tenantId: INFLUNEX_TENANT_ID,
          campaignId: params.campaignId,
          campaignCode: cmp.campaignCode || params.campaignId,
          advertiserId: cmp.advertiserId,
          senderIban: ibanCheck.iban,
          senderName: input.senderName.trim(),
          bankTransactionRef: cleanRef,
          receiptFilePath: receiptPath,
          status: "PAYMENT_REVIEW",
          updatedAt: now,
        },
        { merge: true }
      );
      tx.set(campaignRef, next, { merge: true });
      return next;
    });
    return { campaign: updated };
  }

  if (input.action === "SWITCH_TO_POSTPAID") {
    const updated = await db.runTransaction(async (tx) => {
      const snap = await tx.get(campaignRef);
      if (!snap.exists) throw new CampaignNotFoundError();
      const cmp = snap.data() as CampaignRecord;
      if (
        cmp.fundingModel !== "PREPAID" ||
        cmp.fundingStatus !== "PAYMENT_PENDING"
      ) {
        throw new OrderConflictError(
          "Yalnızca henüz ödemesi bildirilmemiş ön ödemeli kampanyalar ücretsiz ilana çevrilebilir."
        );
      }
      const prevLockRef = cmp.fundingBankTransactionRef
        ? db
            .collection("influnex_bankRefs")
            .doc(buildBankRefLockId(cmp.fundingBankTransactionRef))
        : null;
      const prevLockSnap = prevLockRef ? await tx.get(prevLockRef) : null;
      const next: CampaignRecord = {
        ...cmp,
        fundingModel: "POSTPAID_PER_ORDER",
        distributionMode: "MANUAL_PROPOSALS",
        fundingStatus: "CANCELLED",
        status: "OPEN",
        updatedAt: now,
      };
      if (
        prevLockRef &&
        prevLockSnap?.exists &&
        (prevLockSnap.data() as { ownerId?: unknown })?.ownerId === params.campaignId
      ) {
        tx.set(prevLockRef, { active: false, updatedAt: now }, { merge: true });
      }
      tx.set(campaignRef, next, { merge: true });
      return next;
    });
    return { campaign: updated };
  }

  if (input.action === "UPGRADE_TO_PREPAID") {
    if (isNonCashCampaignType(preData.campaignType)) {
      throw new CampaignFundingValidationError(
        "Ürün veya deneyim takaslı kampanyalar ön ödemeli bütçeye dönüştürülemez."
      );
    }
    const existingOrdersSnap = await db
      .collection("influnex_orders")
      .where("campaignId", "==", params.campaignId)
      .get();
    if (!existingOrdersSnap.empty) {
      throw new OrderConflictError(
        "Bu kampanyada zaten oluşturulmuş sipariş bulunuyor; sonradan ön ödemeli havuza çevrilemez."
      );
    }
    const code = preData.campaignCode || (await allocateNextCampaignCode());

    const updated = await db.runTransaction(async (tx) => {
      const snap = await tx.get(campaignRef);
      if (!snap.exists) throw new CampaignNotFoundError();
      const cmp = snap.data() as CampaignRecord;
      if (cmp.fundingModel === "PREPAID") {
        throw new OrderConflictError("Kampanya zaten ön ödemeli modelde.");
      }
      if (cmp.status === "CLOSED") {
        throw new OrderConflictError("Kapatılmış kampanya fonlanamaz.");
      }
      const next: CampaignRecord = {
        ...cmp,
        campaignCode: cmp.campaignCode || code,
        fundingModel: "PREPAID",
        fundingStatus: "PAYMENT_PENDING",
        status: "IN_REVIEW",
        fundedAmountMinorUnits: 0,
        allocatedAmountMinorUnits: 0,
        remainingAmountMinorUnits: 0,
        refundedAmountMinorUnits: 0,
        updatedAt: now,
      };
      tx.set(campaignRef, next, { merge: true });
      return next;
    });
    return { campaign: updated };
  }

  if (input.action === "APPROVE_FUNDING") {
    const updated = await db.runTransaction(async (tx) => {
      const snap = await tx.get(campaignRef);
      if (!snap.exists) throw new CampaignNotFoundError();
      const cmp = snap.data() as CampaignRecord;
      if (cmp.fundingModel !== "PREPAID" || cmp.fundingStatus !== "PAYMENT_REVIEW") {
        throw new OrderConflictError(
          "Onaylanacak dekont incelemesinde ön ödemeli kampanya bulunamadı."
        );
      }
      if (!cmp.fundingBankTransactionRef) {
        throw new CampaignFundingValidationError(
          "Banka işlem referansı olmadan kampanya bütçesi onaylanamaz."
        );
      }
      if (!cmp.fundingReceiptFilePath) {
        throw new CampaignFundingValidationError(
          "Dekont dosyası olmadan kampanya bütçesi onaylanamaz."
        );
      }

      const receivedMinor =
        input.receivedAmountMinorUnits ?? cmp.budgetMinorUnits;
      const evalRes = evaluateBankTransferAmount(
        cmp.budgetMinorUnits,
        receivedMinor
      );
      if (!evalRes.canApproveOrderPayment) {
        throw new CampaignFundingValidationError(
          `[UNDERPAID_TRANSFER_BLOCKED] Beklenen ${cmp.budgetMinorUnits} kuruş, gelen ${receivedMinor} kuruş.`
        );
      }

      const campaignCode = cmp.campaignCode || cmp.id;
      const collectKey = `cmp_fund_collect_${cmp.id}_${cmp.fundingBankTransactionRef}`;
      const ledgerRef = db
        .collection("influnex_financialLedger")
        .doc(sanitizeLedgerId(collectKey));
      const existingLedger = await tx.get(ledgerRef);
      if (existingLedger.exists) {
        throw new OrderConflictError(
          `[DUPLICATE_FINANCIAL_OPERATION] idempotencyKey="${collectKey}" daha önce işlenmiş.`
        );
      }

      const excessRef =
        evalRes.status === "OVERPAID"
          ? db
              .collection("influnex_financialLedger")
              .doc(
                sanitizeLedgerId(
                  `cmp_overpay_${cmp.id}_${cmp.fundingBankTransactionRef}`
                )
              )
          : null;
      if (excessRef) {
        const excessSnap = await tx.get(excessRef);
        if (excessSnap.exists) {
          throw new OrderConflictError("Fazla ödeme kaydı zaten işlenmiş.");
        }
      }

      const next: CampaignRecord = {
        ...cmp,
        campaignCode,
        fundingStatus: "FUNDED",
        status: "OPEN",
        fundedAmountMinorUnits: cmp.budgetMinorUnits,
        allocatedAmountMinorUnits: Number(cmp.allocatedAmountMinorUnits ?? 0),
        remainingAmountMinorUnits: cmp.budgetMinorUnits,
        refundedAmountMinorUnits: Number(cmp.refundedAmountMinorUnits ?? 0),
        fundingApprovedAt: now,
        updatedAt: now,
      };
      tx.set(campaignRef, next, { merge: true });
      tx.set(
        ledgerRef,
        buildLedgerDoc({
          orderId: cmp.id,
          orderCode: campaignCode,
          campaignId: cmp.id,
          campaignCode,
          entryType: "CAMPAIGN_BUDGET_COLLECTED",
          amountMinorUnits: cmp.budgetMinorUnits,
          currency: cmp.currency || "TRY",
          direction: "CREDIT",
          bankReferenceId: cmp.fundingBankTransactionRef,
          idempotencyKey: collectKey,
          notes: `Kampanya ön ödemeli bütçesi onaylandı (${campaignCode} • ${cmp.fundingBankTransactionRef})`,
          createdBy: params.actorUid,
          createdAt: now,
        })
      );
      if (excessRef) {
        tx.set(
          excessRef,
          buildLedgerDoc({
            orderId: cmp.id,
            orderCode: campaignCode,
            campaignId: cmp.id,
            campaignCode,
            entryType: "REVERSAL_ADJUSTMENT",
            amountMinorUnits: evalRes.differenceMinorUnits,
            currency: cmp.currency || "TRY",
            direction: "DEBIT",
            bankReferenceId: cmp.fundingBankTransactionRef,
            idempotencyKey: `cmp_overpay_${cmp.id}_${cmp.fundingBankTransactionRef}`,
            notes: `Kampanya fazla ödeme fark kaydı (${evalRes.differenceMinorUnits} kuruş iade edilmeli)`,
            createdBy: params.actorUid,
            createdAt: now,
          })
        );
      }
      return next;
    });
    return { campaign: updated };
  }

  if (input.action === "REJECT_FUNDING") {
    const updated = await db.runTransaction(async (tx) => {
      const snap = await tx.get(campaignRef);
      if (!snap.exists) throw new CampaignNotFoundError();
      const cmp = snap.data() as CampaignRecord;
      if (cmp.fundingModel !== "PREPAID" || cmp.fundingStatus !== "PAYMENT_REVIEW") {
        throw new OrderConflictError(
          "Reddedilecek ödeme incelemesi durumunda kampanya bulunamadı."
        );
      }
      const staleLockRef = cmp.fundingBankTransactionRef
        ? db
            .collection("influnex_bankRefs")
            .doc(buildBankRefLockId(cmp.fundingBankTransactionRef))
        : null;
      const staleLockSnap = staleLockRef ? await tx.get(staleLockRef) : null;
      const next: CampaignRecord = {
        ...cmp,
        fundingStatus: "PAYMENT_PENDING",
        status: "IN_REVIEW",
        fundingBankTransactionRef: "",
        fundingReceiptFilePath: "",
        fundingRejectedReason: input.reason.trim(),
        updatedAt: now,
      };
      if (
        staleLockRef &&
        staleLockSnap?.exists &&
        (staleLockSnap.data() as { ownerId?: unknown })?.ownerId === params.campaignId
      ) {
        tx.set(staleLockRef, { active: false, updatedAt: now }, { merge: true });
      }
      tx.set(campaignRef, next, { merge: true });
      return next;
    });
    return { campaign: updated };
  }

  if (input.action === "CLOSE_AND_REQUEST_REFUND") {
    const updated = await db.runTransaction(async (tx) => {
      const snap = await tx.get(campaignRef);
      if (!snap.exists) throw new CampaignNotFoundError();
      const cmp = snap.data() as CampaignRecord;
      if (cmp.fundingModel !== "PREPAID" || cmp.fundingStatus !== "FUNDED") {
        throw new OrderConflictError(
          "Yalnızca fonlanmış ön ödemeli kampanyalar kapatılıp kalan bütçe iadesi istenebilir."
        );
      }
      const remaining = Number(cmp.remainingAmountMinorUnits ?? 0);
      const next: CampaignRecord = {
        ...cmp,
        status: "CLOSED",
        fundingStatus:
          remaining > 0 ? "CLOSED_REFUND_PENDING" : "CLOSED_SETTLED",
        updatedAt: now,
      };
      tx.set(campaignRef, next, { merge: true });
      return next;
    });
    return { campaign: updated };
  }

  // COMPLETE_BUDGET_REFUND
  const cleanRefundRef = input.refundBankTransactionRef.trim().toUpperCase();
  if (
    await checkDuplicateBankRefInFirestore(
      cleanRefundRef,
      undefined,
      params.campaignId
    )
  ) {
    throw new OrderConflictError(
      `"${cleanRefundRef}" banka referansı başka bir işlemde kullanılmış.`
    );
  }

  try {
    const refundLockRef = db
      .collection("influnex_bankRefs")
      .doc(buildBankRefLockId(cleanRefundRef));
    const updated = await db.runTransaction(async (tx) => {
      const [snap, refundLockSnap] = await Promise.all([
        tx.get(campaignRef),
        tx.get(refundLockRef),
      ]);
      if (!snap.exists) throw new CampaignNotFoundError();
      const cmp = snap.data() as CampaignRecord;
      if (
        cmp.fundingModel !== "PREPAID" ||
        cmp.fundingStatus !== "CLOSED_REFUND_PENDING"
      ) {
        throw new OrderConflictError(
          "İade bekleyen kapalı kampanya bulunamadı."
        );
      }
      const lockData = (refundLockSnap.data() || {}) as {
        active?: unknown;
        ownerId?: unknown;
      };
      if (
        refundLockSnap.exists &&
        lockData.active === true &&
        lockData.ownerId !== params.campaignId
      ) {
        throw new OrderConflictError(
          `"${cleanRefundRef}" banka referansı başka bir işlemde kullanılmış.`
        );
      }
      const remaining = Number(cmp.remainingAmountMinorUnits ?? 0);
      if (remaining <= 0) {
        throw new OrderConflictError("İade edilecek kalan bütçe bulunmuyor.");
      }

      const campaignCode = cmp.campaignCode || cmp.id;
      const refundKey = `cmp_refund_${cmp.id}_${cleanRefundRef}`;
      const ledgerRef = db
        .collection("influnex_financialLedger")
        .doc(sanitizeLedgerId(refundKey));
      const existingLedger = await tx.get(ledgerRef);
      if (existingLedger.exists) {
        throw new OrderConflictError("Bu iade referansı zaten deftere işlenmiş.");
      }

      const next: CampaignRecord = {
        ...cmp,
        status: "CLOSED",
        fundingStatus: "CLOSED_SETTLED",
        refundedAmountMinorUnits:
          Number(cmp.refundedAmountMinorUnits ?? 0) + remaining,
        remainingAmountMinorUnits: 0,
        refundBankTransactionRef: cleanRefundRef,
        refundedAt: now,
        updatedAt: now,
      };
      tx.set(
        refundLockRef,
        {
          id: buildBankRefLockId(cleanRefundRef),
          tenantId: INFLUNEX_TENANT_ID,
          bankRef: cleanRefundRef,
          ownerType: "CAMPAIGN",
          ownerId: params.campaignId,
          active: true,
          updatedAt: now,
        },
        { merge: true }
      );
      tx.set(campaignRef, next, { merge: true });
      tx.set(
        ledgerRef,
        buildLedgerDoc({
          orderId: cmp.id,
          orderCode: campaignCode,
          campaignId: cmp.id,
          campaignCode,
          entryType: "CAMPAIGN_BUDGET_REFUNDED",
          amountMinorUnits: remaining,
          currency: cmp.currency || "TRY",
          direction: "DEBIT",
          bankReferenceId: cleanRefundRef,
          idempotencyKey: refundKey,
          notes:
            input.notes?.trim() ||
            `Kullanılmayan kampanya bütçesi gönderici IBAN'a iade edildi (${campaignCode} • ${cleanRefundRef})`,
          createdBy: params.actorUid,
          createdAt: now,
        })
      );
      return next;
    });
    return { campaign: updated };
  } catch (error) {
    if (
      error instanceof OrderConflictError ||
      error instanceof CampaignFundingValidationError ||
      error instanceof CampaignNotFoundError
    ) {
      throw error;
    }
    throw new OrderPersistenceError(error);
  }
}
