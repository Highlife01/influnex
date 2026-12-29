import { NextResponse } from "next/server";
import { verifyAdminMailRequest } from "@/lib/email/mailAuth";
import { getMailStatusFromCache } from "@/lib/email/mailStore";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(req: Request) {
  const auth = await verifyAdminMailRequest(req);
  if (!auth.allowed) {
    return NextResponse.json({ error: auth.error }, { status: auth.status });
  }
  try {
    const payload = await getMailStatusFromCache();
    return NextResponse.json(payload, {
      headers: { "Cache-Control": "no-store, max-age=0" },
    });
  } catch (error) {
    console.error("[ADMIN_MAIL_STATUS_FAILED]", error);
    return NextResponse.json(
      { error: "MAIL_STATUS_UNAVAILABLE" },
      { status: 500 }
    );
  }
}
