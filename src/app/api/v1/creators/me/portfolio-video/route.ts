import { randomUUID } from "node:crypto";
import { NextResponse } from "next/server";
import { getInfluNexAdminStorageBucket } from "@/lib/firebase/admin";
import {
  getIsolatedStoragePath,
  INFLUNEX_TENANT_ID,
} from "@/lib/firebase/isolation";
import {
  recordApiMutationAudit,
  verifyApiMutationRequest,
} from "@/lib/security/apiGuard";
import {
  MAX_PORTFOLIO_VIDEO_BYTES,
  validatePortfolioVideoUpload,
} from "@/lib/social/portfolioUtils";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function POST(req: Request) {
  const guard = await verifyApiMutationRequest(req, {
    endpoint: "/api/v1/creators/me/portfolio-video",
    action: "UPLOAD_PORTFOLIO_VIDEO",
    allowedRoles: ["CREATOR", "ADMIN"],
    maxRequestsPerMinute: 20,
  });
  if (!guard.allowed) {
    return NextResponse.json({ error: guard.error }, { status: guard.status });
  }

  let formData: FormData;
  try {
    formData = await req.formData();
  } catch {
    return NextResponse.json(
      { error: "Video formu okunamadı (multipart/form-data bekleniyor)." },
      { status: 400 }
    );
  }

  const rawFile = formData.get("file");
  if (!rawFile || typeof rawFile !== "object" || !("arrayBuffer" in rawFile)) {
    return NextResponse.json(
      { error: "Yüklenecek video dosyası bulunamadı." },
      { status: 400 }
    );
  }

  const requestedTargetCreatorId = String(
    formData.get("targetCreatorId") || ""
  ).trim();
  if (
    requestedTargetCreatorId &&
    requestedTargetCreatorId !== guard.actorUid &&
    guard.actorRole !== "ADMIN"
  ) {
    return NextResponse.json(
      { error: "IDOR_FORBIDDEN_PORTFOLIO_UPLOAD" },
      { status: 403 }
    );
  }
  const targetCreatorId =
    guard.actorRole === "ADMIN" && requestedTargetCreatorId
      ? requestedTargetCreatorId
      : guard.actorUid;

  const fileObj = rawFile as File;
  if (fileObj.size > MAX_PORTFOLIO_VIDEO_BYTES) {
    return NextResponse.json(
      { error: "Video dosyası en fazla 25 MB olabilir." },
      { status: 413 }
    );
  }

  const buffer = Buffer.from(await fileObj.arrayBuffer());
  const validation = validatePortfolioVideoUpload(
    buffer,
    fileObj.type || "",
    fileObj.name || ""
  );
  if (!validation.ok) {
    return NextResponse.json({ error: validation.error }, { status: 400 });
  }

  const downloadToken = randomUUID();
  const fileName = `video_${Date.now()}_${randomUUID().slice(0, 8)}.${validation.ext}`;
  const objectPath = getIsolatedStoragePath(
    "public",
    "creators",
    targetCreatorId,
    fileName
  );

  try {
    const bucket = getInfluNexAdminStorageBucket();
    const gcsFile = bucket.file(objectPath);
    await gcsFile.save(buffer, {
      resumable: false,
      metadata: {
        contentType: validation.mimeType,
        cacheControl: "public, max-age=31536000",
        metadata: {
          tenantId: INFLUNEX_TENANT_ID,
          creatorId: targetCreatorId,
          uploadedBy: guard.actorUid,
          firebaseStorageDownloadTokens: downloadToken,
        },
      },
    });

    const contentUrl = `https://firebasestorage.googleapis.com/v0/b/${encodeURIComponent(
      bucket.name
    )}/o/${encodeURIComponent(objectPath)}?alt=media&token=${downloadToken}`;

    await recordApiMutationAudit({
      endpoint: "/api/v1/creators/me/portfolio-video",
      actorUid: guard.actorUid,
      actorRole: guard.actorRole,
      action: "UPLOAD_PORTFOLIO_VIDEO",
      metadata: {
        targetCreatorId,
        objectPath,
        mimeType: validation.mimeType,
        sizeBytes: buffer.length,
      },
    });

    return NextResponse.json(
      {
        ok: true,
        contentUrl,
        objectPath,
        mimeType: validation.mimeType,
        sizeBytes: buffer.length,
      },
      { status: 201 }
    );
  } catch (error) {
    console.error("[PORTFOLIO_VIDEO_UPLOAD_FAILED]", error);
    return NextResponse.json(
      {
        error:
          "Video bulut depolamaya yüklenemedi. Lütfen birkaç dakika sonra tekrar deneyin.",
      },
      { status: 503 }
    );
  }
}
