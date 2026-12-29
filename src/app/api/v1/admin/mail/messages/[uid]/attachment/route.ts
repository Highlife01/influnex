import { NextResponse } from "next/server";
import { readMessageAttachment } from "@/lib/email/imapClient";
import { verifyAdminMailRequest } from "@/lib/email/mailAuth";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(
  req: Request,
  context: { params: Promise<{ uid: string }> }
) {
  const auth = await verifyAdminMailRequest(req);
  if (!auth.allowed) {
    return NextResponse.json({ error: auth.error }, { status: auth.status });
  }

  const { uid: uidRaw } = await context.params;
  const uid = Number(uidRaw);
  const sp = new URL(req.url).searchParams;
  const index = Number(sp.get("index") || "0");
  const folder = (sp.get("folder") || "inbox").trim().slice(0, 120);

  if (!Number.isInteger(uid) || uid <= 0 || !Number.isInteger(index) || index < 0) {
    return NextResponse.json({ error: "INVALID_PARAMETERS" }, { status: 400 });
  }

  try {
    const file = await readMessageAttachment({ folder, uid, index });
    if (!file) {
      return NextResponse.json({ error: "ATTACHMENT_NOT_FOUND" }, { status: 404 });
    }
    const body = new Uint8Array(file.content);
    return new NextResponse(body, {
      status: 200,
      headers: {
        "Content-Type": file.contentType || "application/octet-stream",
        "Content-Disposition": `attachment; filename="${file.filename}"`,
        "X-Content-Type-Options": "nosniff",
        "Cache-Control": "no-store, max-age=0",
      },
    });
  } catch (error) {
    console.error("[ADMIN_MAIL_ATTACHMENT_FAILED]", error);
    return NextResponse.json(
      { error: "ATTACHMENT_UNAVAILABLE" },
      { status: 502 }
    );
  }
}
