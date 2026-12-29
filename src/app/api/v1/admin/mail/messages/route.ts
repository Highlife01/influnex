import { NextResponse } from "next/server";
import { listFolderMessages } from "@/lib/email/imapClient";
import { verifyAdminMailRequest } from "@/lib/email/mailAuth";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(req: Request) {
  const auth = await verifyAdminMailRequest(req);
  if (!auth.allowed) {
    return NextResponse.json({ error: auth.error }, { status: auth.status });
  }

  const sp = new URL(req.url).searchParams;
  const folder = (sp.get("folder") || "inbox").trim().slice(0, 120);
  const query = (sp.get("q") || "").trim().slice(0, 120);
  const unseenOnly = sp.get("unseen") === "1";
  const flaggedOnly = sp.get("flagged") === "1";
  const cursorRaw = Number(sp.get("cursor") || "0");
  const cursorUid =
    Number.isInteger(cursorRaw) && cursorRaw > 0 ? cursorRaw : null;
  const limitRaw = Number(sp.get("limit") || "30");
  const limit = Number.isInteger(limitRaw) ? limitRaw : 30;

  try {
    const result = await listFolderMessages({
      folder,
      query,
      unseenOnly,
      flaggedOnly,
      cursorUid,
      limit,
    });
    return NextResponse.json(result, {
      headers: { "Cache-Control": "no-store, max-age=0" },
    });
  } catch (error) {
    console.error("[ADMIN_MAIL_LIST_FAILED]", error);
    return NextResponse.json(
      { error: "MAIL_LIST_UNAVAILABLE" },
      { status: 502 }
    );
  }
}
