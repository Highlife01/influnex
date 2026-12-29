import { NextResponse } from "next/server";
import { listMailFolders } from "@/lib/email/imapClient";
import { verifyAdminMailRequest } from "@/lib/email/mailAuth";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(req: Request) {
  const auth = await verifyAdminMailRequest(req);
  if (!auth.allowed) {
    return NextResponse.json({ error: auth.error }, { status: auth.status });
  }
  try {
    const folders = await listMailFolders();
    return NextResponse.json(
      { folders },
      { headers: { "Cache-Control": "no-store, max-age=0" } }
    );
  } catch (error) {
    console.error("[ADMIN_MAIL_FOLDERS_FAILED]", error);
    return NextResponse.json(
      { error: "MAIL_FOLDERS_UNAVAILABLE" },
      { status: 502 }
    );
  }
}
