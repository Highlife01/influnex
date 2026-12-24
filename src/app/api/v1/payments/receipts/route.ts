import { randomUUID } from "node:crypto";
import { NextResponse } from "next/server";
import { getInfluNexAdminServices, getInfluNexAdminStorageBucket } from "@/lib/firebase/admin";
import { INFLUNEX_TENANT_ID } from "@/lib/firebase/isolation";
import {
  buildReceiptObjectPath,
  parseReceiptObjectPath,
} from "@/lib/payments/receiptPath";
import {
  downloadReceiptFile,
  ReceiptStorageError,
} from "@/lib/payments/receiptStorage";
import {
  recordApiMutationAudit,
  verifyApiMutationRequest,
  verifyApiTokenRequest,
} from "@/lib/security/apiGuard";
import {
  MAX_RECEIPT_FILE_SIZE_BYTES,
  validateReceiptUpload,
} from "@/lib/security/fileValidator";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const UNPAID_ORDER_STATUSES = new Set(["PAYMENT_PENDING", "PAYMENT_REVIEW"]);
const UNPAID_CAMPAIGN_FUNDING = new Set(["PAYMENT_PENDING", "PAYMENT_REVIEW"]);

function jsonError(error: string, status: number) {
  return NextResponse.json({ error }, { status });
}

export async function GET(req: Request) {
  const guard = await verifyApiTokenRequest(req, {
    allowedRoles: ["ADVERTISER", "ADMIN"],
  });
  if (!guard.allowed) {
    return jsonError(guard.error, guard.status);
  }

  const url = new URL(req.url);
  const objectPath = String(url.searchParams.get("path") || "").trim();
  const parsed = parseReceiptObjectPath(objectPath);
  if (!parsed) {
    return jsonError("Geçersiz dekont yolu.", 400);
  }
  if (guard.actorRole !== "ADMIN" && guard.actorUid !== parsed.advertiserId) {
    return jsonError("IDOR_FORBIDDEN_RECEIPT_ACCESS", 403);
  }

  try {
    const file = await downloadReceiptFile(objectPath);
    return new NextResponse(new Uint8Array(file.bytes), {
      status: 200,
      headers: {
        "Content-Type": file.contentType,
        "Content-Disposition": `inline; filename="${file.fileName.replace(/"/g, "")}"`,
        "Cache-Control": "private, no-store",
        "X-Content-Type-Options": "nosniff",
      },
    });
  } catch (error) {
    if (error instanceof ReceiptStorageError) {
      return jsonError(error.message, 503);
    }
    if (error instanceof Error && error.message.startsWith("[")) {
      return jsonError(error.message, 404);
    }
    console.error("[RECEIPT_DOWNLOAD_FAILED]", error);
    return jsonError("Dekont dosyası açılamadı.", 500);
  }
}

export async function POST(req: Request) {
  const guard = await verifyApiMutationRequest(req, {
    endpoint: "/api/v1/payments/receipts",
    action: "UPLOAD_PAYMENT_RECEIPT",
    allowedRoles: ["ADVERTISER", "ADMIN"],
    maxRequestsPerMinute: 20,
  });
  if (!guard.allowed) {
    return jsonError(guard.error, guard.status);
  }

  let formData: FormData;
  try {
    formData = await req.formData();
  } catch {
    return jsonError("Dekont formu okunamadı (multipart/form-data bekleniyor).", 400);
  }

  const rawFile = formData.get("file");
  if (!rawFile || typeof rawFile !== "object" || !("arrayBuffer" in rawFile)) {
    return jsonError("Yüklenecek dekont dosyası bulunamadı.", 400);
  }

  const orderId = String(formData.get("orderId") || "").trim();
  const campaignId = String(formData.get("campaignId") || "").trim();
  if (Boolean(orderId) === Boolean(campaignId)) {
    return jsonError("Dekont ya bir siparişe ya da bir kampanyaya bağlanmalıdır.", 400);
  }

  const fileObj = rawFile as File;
  if (fileObj.size > MAX_RECEIPT_FILE_SIZE_BYTES) {
    return jsonError("Dekont dosyası en fazla 5 MB olabilir.", 413);
  }

  const buffer = Buffer.from(await fileObj.arrayBuffer());
  const validation = validateReceiptUpload({
    fileName: fileObj.name || "dekont.pdf",
    mimeType: fileObj.type || "",
    sizeBytes: buffer.length,
    headerBytes: buffer,
  });
  if (!validation.valid || !validation.sanitizedFileName) {
    return jsonError(
      validation.reason === "FILE_TOO_LARGE_MAX_5MB"
        ? "Dekont dosyası en fazla 5 MB olabilir."
        : "Dekont yalnızca PDF, JPG veya PNG olabilir ve dosya içeriği doğrulanmalıdır.",
      400
    );
  }

  try {
    const db = getInfluNexAdminServices().firestore;
    let advertiserId = "";
    let ownerId = "";

    if (orderId) {
      const orderSnap = await db.collection("influnex_orders").doc(orderId).get();
      if (!orderSnap.exists) return jsonError("Sipariş bulunamadı.", 404);
      const order = orderSnap.data() as Record<string, unknown>;
      if (order.tenantId && order.tenantId !== INFLUNEX_TENANT_ID) {
        return jsonError("Sipariş bulunamadı.", 404);
      }
      advertiserId = String(order.advertiserId || "");
      ownerId = String(order.id || orderSnap.id);
      if (guard.actorRole !== "ADMIN" && guard.actorUid !== advertiserId) {
        return jsonError("Bu siparişe yalnızca siparişi açan marka dekont yükleyebilir.", 403);
      }
      const status = String(order.status || order.state || "");
      if (!UNPAID_ORDER_STATUSES.has(status)) {
        return jsonError("Bu sipariş ödeme aşamasını geçmiş; yeni dekont yüklenemez.", 409);
      }
    } else {
      const campaignSnap = await db.collection("influnex_campaigns").doc(campaignId).get();
      if (!campaignSnap.exists) return jsonError("Kampanya bulunamadı.", 404);
      const campaign = campaignSnap.data() as Record<string, unknown>;
      if (campaign.tenantId && campaign.tenantId !== INFLUNEX_TENANT_ID) {
        return jsonError("Kampanya bulunamadı.", 404);
      }
      if (campaign.fundingModel !== "PREPAID") {
        return jsonError("Dekont yalnızca ön ödemeli kampanya bütçesi için yüklenir.", 409);
      }
      advertiserId = String(campaign.advertiserId || "");
      ownerId = String(campaign.id || campaignSnap.id);
      if (guard.actorRole !== "ADMIN" && guard.actorUid !== advertiserId) {
        return jsonError("Bu kampanyaya yalnızca sahibi dekont yükleyebilir.", 403);
      }
      const fundingStatus = String(campaign.fundingStatus || "");
      if (!UNPAID_CAMPAIGN_FUNDING.has(fundingStatus)) {
        return jsonError("Bu kampanya ödeme aşamasını geçmiş; yeni dekont yüklenemez.", 409);
      }
    }

    if (!advertiserId || !ownerId) {
      return jsonError("Dekont sahibi doğrulanamadı.", 400);
    }

    const fileName = `${Date.now()}_${randomUUID().slice(0, 8)}_${validation.sanitizedFileName}`;
    const objectPath = buildReceiptObjectPath(advertiserId, ownerId, fileName);

    await getInfluNexAdminStorageBucket()
      .file(objectPath)
      .save(buffer, {
        resumable: false,
        metadata: {
          contentType: fileObj.type,
          cacheControl: "private, no-store",
          metadata: {
            tenantId: INFLUNEX_TENANT_ID,
            advertiserId,
            ownerId,
            uploadedBy: guard.actorUid,
          },
        },
      });

    await recordApiMutationAudit({
      endpoint: "/api/v1/payments/receipts",
      actorUid: guard.actorUid,
      actorRole: guard.actorRole,
      action: "UPLOAD_PAYMENT_RECEIPT",
      metadata: {
        objectPath,
        orderId: orderId || "",
        campaignId: campaignId || "",
        mimeType: fileObj.type,
        sizeBytes: buffer.length,
      },
    });

    return NextResponse.json(
      {
        ok: true,
        receiptFilePath: objectPath,
        mimeType: fileObj.type,
        sizeBytes: buffer.length,
      },
      { status: 201 }
    );
  } catch (error) {
    console.error("[RECEIPT_UPLOAD_FAILED]", error);
    return jsonError(
      "Dekont bulut depolamaya yüklenemedi. Lütfen birkaç dakika sonra tekrar deneyin.",
      503
    );
  }
}
