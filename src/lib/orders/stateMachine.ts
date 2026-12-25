/**
 * INFLUNEX 15-STATE ORDER STATE MACHINE & BANK TRANSFER VERIFICATION ENGINE
 * - Zero direct client-side state updates.
 * - Full audit trail (`orderEvents`) for every state transition.
 * - Prevents duplicate `bankTransactionRef` across orders.
 * - Enforces Ticaret Bakanlığı sponsor disclosure (`#reklam` / `#işbirliği`) on publication.
 * - Automatically accrues 85% creator payout and 15% platform commission upon completion.
 */

import type {
  OrderEventRecord,
  OrderFundingSource,
  OrderRecord,
  OrderStatus,
  UserRole,
} from "../types/domain";
import { INFLUNEX_TENANT_ID } from "../firebase/isolation";
import {
  calculateCommissionBreakdownWithRate,
  evaluateBankTransferAmount,
  ImmutableFinancialLedger,
  PLATFORM_COMMISSION_BPS,
} from "../finance/commission";
import { formatCommissionPercent } from "../finance/creatorCommission";
import { isOwnedReceiptPath } from "../payments/receiptPath";

interface TransitionRule {
  from: OrderStatus[];
  to: OrderStatus;
  allowedRoles: UserRole[];
}

const TRANSITION_RULES: TransitionRule[] = [
  {
    from: ["PAYMENT_PENDING"],
    to: "PAYMENT_REVIEW",
    allowedRoles: ["ADVERTISER"],
  },
  {
    from: ["PAYMENT_PENDING", "PAYMENT_REVIEW"],
    to: "CANCELLED",
    allowedRoles: ["ADVERTISER", "ADMIN"],
  },
  {
    from: ["PAYMENT_REVIEW"],
    to: "PAID",
    allowedRoles: ["ADMIN"],
  },
  {
    from: ["PAYMENT_REVIEW"],
    to: "PAYMENT_PENDING",
    allowedRoles: ["ADMIN"],
  },
  {
    from: ["PAID"],
    to: "IN_PROGRESS",
    allowedRoles: ["CREATOR", "ADMIN"],
  },
  {
    from: ["IN_PROGRESS", "REVISION_REQUESTED"],
    to: "CONTENT_SUBMITTED",
    allowedRoles: ["CREATOR"],
  },
  {
    from: ["CONTENT_SUBMITTED"],
    to: "REVISION_REQUESTED",
    allowedRoles: ["ADVERTISER"],
  },
  {
    from: ["CONTENT_SUBMITTED"],
    to: "CONTENT_APPROVED",
    allowedRoles: ["ADVERTISER"],
  },
  {
    from: ["CONTENT_APPROVED"],
    to: "PUBLISHED",
    allowedRoles: ["CREATOR"],
  },
  {
    from: ["PUBLISHED"],
    to: "COMPLETED",
    allowedRoles: ["ADVERTISER", "ADMIN"],
  },
  {
    from: ["COMPLETED"],
    to: "PAYOUT_PENDING",
    allowedRoles: ["ADMIN"],
  },
  {
    from: ["PAYOUT_PENDING"],
    to: "PAYOUT_COMPLETED",
    allowedRoles: ["ADMIN"],
  },
  {
    from: ["PAID", "IN_PROGRESS", "CONTENT_SUBMITTED", "REVISION_REQUESTED"],
    to: "DISPUTED",
    allowedRoles: ["ADVERTISER", "CREATOR", "ADMIN"],
  },
  {
    from: ["DISPUTED", "PAID"],
    to: "REFUND_PENDING",
    allowedRoles: ["ADMIN"],
  },
  {
    from: ["DISPUTED"],
    to: "IN_PROGRESS",
    allowedRoles: ["ADMIN"],
  },
  {
    from: ["DISPUTED"],
    to: "PUBLISHED",
    allowedRoles: ["ADMIN"],
  },
  {
    from: ["DISPUTED"],
    to: "COMPLETED",
    allowedRoles: ["ADMIN"],
  },
  {
    from: ["REFUND_PENDING"],
    to: "REFUNDED",
    allowedRoles: ["ADMIN"],
  },
];

export interface TransitionRequest {
  orderId: string;
  actorId: string;
  actorRole: UserRole;
  targetStatus: OrderStatus;
  reason: string;
  receiptFilePath?: string;
  bankTransactionRef?: string;
  paidAmountMinorUnits?: number;
  submittedContentUrl?: string;
  publishedPostUrl?: string;
  sponsorDisclosureConfirmed?: boolean;
  payoutTransactionRef?: string;
  idempotencyKey?: string;
}

export class OrderStateMachineEngine {
  private orders = new Map<string, OrderRecord>();
  private events: OrderEventRecord[] = [];
  private usedBankTransactionRefs = new Map<string, string>(); // ref -> orderId
  private sequenceCounter = 0;
  public readonly ledger: ImmutableFinancialLedger;

  constructor(ledger?: ImmutableFinancialLedger) {
    this.ledger = ledger || new ImmutableFinancialLedger();
  }

  public generateOrderCode(year = new Date().getFullYear()): string {
    this.sequenceCounter += 1;
    return `INF-${year}-${String(this.sequenceCounter).padStart(6, "0")}`;
  }

  public createOrder(input: {
    id?: string;
    /** Optional externally allocated unique order code (e.g. Firestore atomic counter). */
    orderCode?: string;
    sourceType: "DIRECT_SERVICE" | "CAMPAIGN_PROPOSAL" | "BRAND_OFFER";
    fundingSource?: OrderFundingSource;
    fundedFromCampaignCode?: string;
    initialStatus?: Extract<OrderStatus, "PAYMENT_PENDING" | "PAID">;
    campaignId?: string;
    proposalId?: string;
    brandOfferId?: string;
    /** Optional admin-lowered commission rate in basis points (0..1500). Defaults to 1500 (15%). */
    commissionBps?: number;
    advertiserId: string;
    advertiserBrandName: string;
    creatorId: string;
    creatorUsername: string;
    serviceId: string;
    serviceTitle: string;
    platform: OrderRecord["snapshot"]["platform"];
    grossAmountMinorUnits: number;
    deliveryDays: number;
    maxRevisions: number;
    usageRights: string;
    paidAdsReuseAllowed: boolean;
    acceptedTermsVersion: string;
    attribution?: OrderRecord["attribution"];
  }): OrderRecord {
    if (input.advertiserId === input.creatorId) {
      throw new Error("[SELF_ORDER_BLOCKED] Users cannot place orders on their own services.");
    }

    const breakdown = calculateCommissionBreakdownWithRate(
      input.grossAmountMinorUnits,
      input.commissionBps ?? PLATFORM_COMMISSION_BPS,
      "TRY"
    );
    const now = new Date().toISOString();
    const orderCode = input.orderCode || this.generateOrderCode();
    const id = input.id || `ord_${this.sequenceCounter}`;
    const startStatus: OrderStatus = input.initialStatus || "PAYMENT_PENDING";
    const fundingSource: OrderFundingSource =
      input.fundingSource ||
      (startStatus === "PAID"
        ? "CAMPAIGN_PREPAID_BUDGET"
        : "DIRECT_ORDER_TRANSFER");

    const order: OrderRecord = {
      id,
      orderCode,
      tenantId: INFLUNEX_TENANT_ID,
      sourceType: input.sourceType,
      fundingSource,
      ...(input.fundedFromCampaignCode
        ? { fundedFromCampaignCode: input.fundedFromCampaignCode }
        : {}),
      campaignId: input.campaignId,
      proposalId: input.proposalId,
      ...(input.brandOfferId ? { brandOfferId: input.brandOfferId } : {}),
      ...(input.attribution ? { attribution: input.attribution } : {}),
      advertiserId: input.advertiserId,
      advertiserBrandName: input.advertiserBrandName,
      creatorId: input.creatorId,
      creatorUsername: input.creatorUsername,
      status: startStatus,
      snapshot: Object.freeze({
        serviceId: input.serviceId,
        serviceTitle: input.serviceTitle,
        platform: input.platform,
        grossAmountMinorUnits: breakdown.grossAmountMinorUnits,
        commissionBps: breakdown.commissionBps,
        creatorPayoutBps: breakdown.creatorPayoutBps,
        platformCommissionMinorUnits: breakdown.platformCommissionMinorUnits,
        creatorNetPayoutMinorUnits: breakdown.creatorNetPayoutMinorUnits,
        currency: breakdown.currency,
        deliveryDays: input.deliveryDays,
        maxRevisions: input.maxRevisions,
        usageRights: input.usageRights,
        paidAdsReuseAllowed: input.paidAdsReuseAllowed,
        requiresSponsorDisclosure: true,
        acceptedTermsVersion: input.acceptedTermsVersion,
        capturedAt: now,
      }),
      revisionsUsed: 0,
      sponsorDisclosureTagVerified: false,
      createdAt: now,
      updatedAt: now,
    };

    this.orders.set(order.id, order);
    this.recordEvent({
      order,
      actorId: input.advertiserId,
      actorRole: "ADVERTISER",
      previousStatus: null,
      newStatus: startStatus,
      reason:
        startStatus === "PAID"
          ? `Kampanya ön ödemeli bütçesinden (${input.fundedFromCampaignCode || input.campaignId || "PREPAID"}) ayrıldı; çekim başlatılabilir.`
          : "Sipariş oluşturuldu; banka havalesi / EFT / FAST dekontu bekleniyor.",
    });

    return order;
  }

  public getOrder(orderId: string): OrderRecord | undefined {
    return this.orders.get(orderId);
  }

  /**
   * Restores an order loaded from Firestore into the in-memory state machine.
   * With `force`, replaces any stale in-memory copy (Cloud Run may serve consecutive
   * requests of one order from different instances; Firestore is the source of truth).
   */
  public hydrateOrder(order: OrderRecord, force = false): void {
    if (force || !this.orders.has(order.id)) {
      this.orders.set(order.id, order);
      if (order.bankTransactionRef) {
        this.usedBankTransactionRefs.set(
          order.bankTransactionRef.trim().toUpperCase(),
          order.id
        );
      }
    }
  }

  /** Drops an order that could not be persisted so it never lingers as an in-memory ghost. */
  public removeOrder(orderId: string): void {
    this.orders.delete(orderId);
    this.events = this.events.filter((e) => e.orderId !== orderId);
  }

  public getAllOrders(): OrderRecord[] {
    return Array.from(this.orders.values());
  }

  public getOrderEvents(orderId: string): OrderEventRecord[] {
    return this.events.filter((e) => e.orderId === orderId);
  }

  public transition(req: TransitionRequest): OrderRecord {
    const stored = this.orders.get(req.orderId);
    if (!stored) {
      throw new Error(`[ORDER_NOT_FOUND] Order ${req.orderId} does not exist.`);
    }
    // Work on a copy: a guard that throws must leave the stored order untouched.
    const order: OrderRecord = { ...stored };

    // 1. Verify Ownership / Role authorization
    if (
      req.actorRole === "ADVERTISER" &&
      req.actorId !== order.advertiserId
    ) {
      throw new Error("[IDOR_BLOCKED] Advertiser does not own this order.");
    }
    if (req.actorRole === "CREATOR" && req.actorId !== order.creatorId) {
      throw new Error("[IDOR_BLOCKED] Creator is not assigned to this order.");
    }

    const rule = TRANSITION_RULES.find(
      (r) =>
        r.from.includes(order.status) &&
        r.to === req.targetStatus
    );

    if (!rule) {
      throw new Error(
        `[INVALID_STATE_TRANSITION] Cannot transition order from ${order.status} to ${req.targetStatus}.`
      );
    }

    if (!rule.allowedRoles.includes(req.actorRole)) {
      throw new Error(
        `[UNAUTHORIZED_ROLE_TRANSITION] Role ${req.actorRole} is not permitted to transition order to ${req.targetStatus}.`
      );
    }

    // 2. Domain-Specific Guard Checks per Target State
    if (
      req.targetStatus === "PAYOUT_COMPLETED" &&
      (!req.payoutTransactionRef || req.payoutTransactionRef.trim().length < 4)
    ) {
      throw new Error(
        "[PAYOUT_REF_REQUIRED] Bank payout transaction reference is required to mark payout as completed."
      );
    }
    if (
      req.targetStatus === "REFUNDED" &&
      order.fundingSource !== "CAMPAIGN_PREPAID_BUDGET" &&
      !req.bankTransactionRef
    ) {
      throw new Error("[REFUND_REF_REQUIRED] Refund bank reference ID is required.");
    }

    // Release previously claimed bank reference when rejecting payment evidence or cancelling an unpaid order.
    if (req.targetStatus === "PAYMENT_PENDING" || req.targetStatus === "CANCELLED") {
      if (order.bankTransactionRef) {
        const staleRef = order.bankTransactionRef.trim().toUpperCase();
        if (this.usedBankTransactionRefs.get(staleRef) === order.id) {
          this.usedBankTransactionRefs.delete(staleRef);
        }
        order.bankTransactionRef = undefined;
      }
      order.receiptFilePath = undefined;
    }

    if (req.targetStatus === "PAYMENT_REVIEW") {
      // Advertiser payment evidence is both the uploaded receipt and the bank reference.
      const cleanReceipt = (req.receiptFilePath ?? "").trim();
      const hasReceipt = isOwnedReceiptPath(
        cleanReceipt,
        order.advertiserId,
        order.id
      );
      const declaredRef = (req.bankTransactionRef ?? "").trim().toUpperCase();
      if (!hasReceipt) {
        throw new Error(
          "[RECEIPT_REQUIRED] A private receipt file owned by this advertiser and order is required to submit payment for review."
        );
      }
      if (declaredRef.length < 4) {
        throw new Error(
          "[BANK_REF_REQUIRED] Bank transaction reference number is required to submit payment for review."
        );
      }
      const existingOrderForRef = this.usedBankTransactionRefs.get(declaredRef);
      if (existingOrderForRef && existingOrderForRef !== order.id) {
        throw new Error(
          `[DUPLICATE_BANK_TRANSFER_REF] Bank transaction reference "${declaredRef}" was already used for order ${existingOrderForRef}.`
        );
      }
      this.usedBankTransactionRefs.set(declaredRef, order.id);
      order.bankTransactionRef = declaredRef;
      order.receiptFilePath = cleanReceipt;
    }

    if (req.targetStatus === "PAID") {
      // The admin confirms the reference the brand declared, or enters the one seen at the bank.
      const normalizedRef = (req.bankTransactionRef ?? order.bankTransactionRef ?? "")
        .trim()
        .toUpperCase();
      if (normalizedRef.length < 4) {
        throw new Error(
          "[BANK_REF_REQUIRED] Bank transaction reference number is required for admin payment approval."
        );
      }
      if (!order.receiptFilePath) {
        throw new Error(
          "[RECEIPT_REQUIRED] A stored receipt file is required before admin payment approval."
        );
      }
      const existingOrderForRef = this.usedBankTransactionRefs.get(normalizedRef);
      if (existingOrderForRef && existingOrderForRef !== order.id) {
        throw new Error(
          `[DUPLICATE_BANK_TRANSFER_REF] Bank transaction reference "${normalizedRef}" was already used for order ${existingOrderForRef}.`
        );
      }

      const paidAmount =
        req.paidAmountMinorUnits ?? order.snapshot.grossAmountMinorUnits;
      const evaluation = evaluateBankTransferAmount(
        order.snapshot.grossAmountMinorUnits,
        paidAmount
      );
      if (!evaluation.canApproveOrderPayment) {
        throw new Error(
          `[UNDERPAID_TRANSFER_BLOCKED] Expected ${order.snapshot.grossAmountMinorUnits} kuruş, received ${paidAmount} kuruş.`
        );
      }

      this.usedBankTransactionRefs.set(normalizedRef, order.id);
      order.bankTransactionRef = normalizedRef;

      this.ledger.appendEntry({
        orderId: order.id,
        orderCode: order.orderCode,
        entryType: "PAYMENT_COLLECTED",
        amountMinorUnits: order.snapshot.grossAmountMinorUnits,
        currency: order.snapshot.currency,
        direction: "CREDIT",
        bankReferenceId: normalizedRef,
        idempotencyKey: req.idempotencyKey || `pay_collect_${order.id}_${normalizedRef}`,
        notes: `Banka havalesi/EFT onaylandı (${normalizedRef})`,
        createdBy: req.actorId,
      });

      if (evaluation.status === "OVERPAID") {
        this.ledger.appendEntry({
          orderId: order.id,
          orderCode: order.orderCode,
          entryType: "REVERSAL_ADJUSTMENT",
          amountMinorUnits: evaluation.differenceMinorUnits,
          currency: order.snapshot.currency,
          direction: "DEBIT",
          bankReferenceId: normalizedRef,
          idempotencyKey: `overpay_adj_${order.id}_${normalizedRef}`,
          notes: `Fazla ödeme fark kaydı (${evaluation.differenceMinorUnits} kuruş iade/mahsup bekliyor)`,
          createdBy: req.actorId,
        });
      }
    }

    if (req.targetStatus === "CONTENT_SUBMITTED") {
      if (!req.submittedContentUrl) {
        throw new Error(
          "[CONTENT_URL_REQUIRED] Creator must provide a valid content preview or deliverable URL."
        );
      }
      order.submittedContentUrl = req.submittedContentUrl;
      order.submittedContentNotes = req.reason;
    }

    if (req.targetStatus === "REVISION_REQUESTED") {
      if (order.revisionsUsed >= order.snapshot.maxRevisions) {
        throw new Error(
          `[MAX_REVISIONS_EXCEEDED] Maximum allowed revisions (${order.snapshot.maxRevisions}) already used.`
        );
      }
      order.revisionsUsed += 1;
      order.lastRevisionReason = req.reason;
    }

    if (req.targetStatus === "PUBLISHED") {
      if (!req.publishedPostUrl) {
        throw new Error("[PUBLISHED_URL_REQUIRED] Live publication link is required.");
      }
      if (!req.sponsorDisclosureConfirmed) {
        throw new Error(
          "[SPONSOR_DISCLOSURE_REQUIRED] Ticaret Bakanlığı mevzuatı gereği #reklam veya #işbirliği etiketi onayı zorunludur."
        );
      }
      order.publishedPostUrl = req.publishedPostUrl;
      order.sponsorDisclosureTagVerified = true;
    }

    const previousStatus = order.status;
    order.status = req.targetStatus;
    order.updatedAt = new Date().toISOString();
    this.orders.set(order.id, order);

    this.recordEvent({
      order,
      actorId: req.actorId,
      actorRole: req.actorRole,
      previousStatus,
      newStatus: req.targetStatus,
      reason: req.reason,
      referenceFileUrl: req.receiptFilePath || req.submittedContentUrl || req.publishedPostUrl,
      bankReferenceId: req.bankTransactionRef || req.payoutTransactionRef,
    });

    // When order reaches COMPLETED, automatically recognize platform commission and accrue creator payout (PAYOUT_PENDING)
    if (req.targetStatus === "COMPLETED") {
      const commPct = formatCommissionPercent(order.snapshot.commissionBps);
      const payoutPct = formatCommissionPercent(order.snapshot.creatorPayoutBps);
      this.ledger.appendEntry({
        orderId: order.id,
        orderCode: order.orderCode,
        entryType: "COMMISSION_RECOGNIZED",
        amountMinorUnits: order.snapshot.platformCommissionMinorUnits,
        currency: order.snapshot.currency,
        direction: "CREDIT",
        idempotencyKey: `comm_rec_${order.id}`,
        notes: `%${commPct} Platform komisyonu tahakkuku (${order.orderCode})`,
        createdBy: req.actorId,
      });

      this.ledger.appendEntry({
        orderId: order.id,
        orderCode: order.orderCode,
        entryType: "CREATOR_PAYOUT_ACCRUED",
        amountMinorUnits: order.snapshot.creatorNetPayoutMinorUnits,
        currency: order.snapshot.currency,
        direction: "DEBIT",
        idempotencyKey: `payout_acc_${order.id}`,
        notes: `%${payoutPct} Influencer hakediş tahakkuku (${order.orderCode})`,
        createdBy: req.actorId,
      });

      order.status = "PAYOUT_PENDING";
      this.recordEvent({
        order,
        actorId: "SYSTEM",
        actorRole: "ADMIN",
        previousStatus: "COMPLETED",
        newStatus: "PAYOUT_PENDING",
        reason: `Sipariş tamamlandı; %${commPct} komisyon ayrıldı ve %${payoutPct} influencer hakedişi ödeme kuyruğuna alındı.`,
      });
    }

    if (req.targetStatus === "PAYOUT_COMPLETED" && req.payoutTransactionRef) {
      const payoutPct = formatCommissionPercent(order.snapshot.creatorPayoutBps);
      order.payoutTransactionRef = req.payoutTransactionRef.trim().toUpperCase();
      this.ledger.appendEntry({
        orderId: order.id,
        orderCode: order.orderCode,
        entryType: "CREATOR_PAYOUT_SETTLED",
        amountMinorUnits: order.snapshot.creatorNetPayoutMinorUnits,
        currency: order.snapshot.currency,
        direction: "DEBIT",
        bankReferenceId: order.payoutTransactionRef,
        idempotencyKey:
          req.idempotencyKey || `payout_settle_${order.id}`,
        notes: `%${payoutPct} Influencer hakediş banka ödemesi tamamlandı (${order.payoutTransactionRef})`,
        createdBy: req.actorId,
      });
    }

    if (
      req.targetStatus === "REFUNDED" &&
      req.bankTransactionRef &&
      order.fundingSource !== "CAMPAIGN_PREPAID_BUDGET"
    ) {
      this.ledger.appendEntry({
        orderId: order.id,
        orderCode: order.orderCode,
        entryType: "REFUND_ISSUED",
        amountMinorUnits: order.snapshot.grossAmountMinorUnits,
        currency: order.snapshot.currency,
        direction: "DEBIT",
        bankReferenceId: req.bankTransactionRef,
        idempotencyKey: req.idempotencyKey || `refund_${order.id}`,
        notes: `Sipariş iptal/uyuşmazlık iadesi tamamlandı (${req.bankTransactionRef})`,
        createdBy: req.actorId,
      });
    }

    return order;
  }

  private recordEvent(params: {
    order: OrderRecord;
    actorId: string;
    actorRole: UserRole | "SYSTEM";
    previousStatus: OrderStatus | null;
    newStatus: OrderStatus;
    reason: string;
    referenceFileUrl?: string;
    bankReferenceId?: string;
  }): void {
    const event: OrderEventRecord = {
      id: `evt_${this.events.length + 1}`,
      tenantId: INFLUNEX_TENANT_ID,
      orderId: params.order.id,
      orderCode: params.order.orderCode,
      advertiserId: params.order.advertiserId,
      creatorId: params.order.creatorId,
      actorId: params.actorId,
      actorRole: params.actorRole,
      previousStatus: params.previousStatus,
      newStatus: params.newStatus,
      reason: params.reason,
      referenceFileUrl: params.referenceFileUrl,
      bankReferenceId: params.bankReferenceId,
      createdAt: new Date().toISOString(),
    };
    this.events.push(Object.freeze(event));
  }
}
