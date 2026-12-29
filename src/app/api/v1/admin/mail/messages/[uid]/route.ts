import { NextResponse } from "next/server";
import { readFullMessage } from "@/lib/email/imapClient";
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
  if (!Number.isInteger(uid) || uid <= 0) {
    return NextResponse.json({ error: "INVALID_UID" }, { status: 400 });
  }

  const sp = new URL(req.url).searchParams;
  const folder = (sp.get("folder") || "inbox").trim().slice(0, 120);
  const markSeen = sp.get("markSeen") === "1";

  try {
    const message = await readFullMessage({ folder, uid, markSeen });
    if (!message) {
      return NextResponse.json({ error: "MESSAGE_NOT_FOUND" }, { status: 404 });
    }
    return NextResponse.json(
      { message },
      { headers: { "Cache-Control": "no-store, max-age=0" } }
    );
  } catch (error) {
    console.error("[ADMIN_MAIL_READ_FAILED]", error);
    return NextResponse.json(
      { error: "MAIL_READ_UNAVAILABLE" },
      { status: 502 }
    );
  }
}
