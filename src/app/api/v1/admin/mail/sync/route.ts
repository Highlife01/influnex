import { NextResponse } from "next/server";
import { verifyMailSyncRequest } from "@/lib/email/mailAuth";
import { runIncrementalInboxSync } from "@/lib/email/mailStore";
import { recordApiMutationAudit } from "@/lib/security/apiGuard";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function POST(req: Request) {
  const auth = await verifyMailSyncRequest(req);
  if (!auth.allowed) {
    return NextResponse.json({ error: auth.error }, { status: auth.status });
  }

  const url = new URL(req.url);
  const force =
    auth.actorRole === "ADMIN" && url.searchParams.get("force") === "1";

  try {
    const result = await runIncrementalInboxSync({ force });
    await recordApiMutationAudit({
      endpoint: "/api/v1/admin/mail/sync",
      actorUid: auth.actorUid,
      actorRole: "ADMIN",
      action: force ? "MAIL_SYNC_MANUAL" : "MAIL_SYNC_SCHEDULED",
      metadata: {
        skipped: result.skipped,
        reason: result.reason || null,
        unreadInbox: result.payload.state.unreadInbox,
        newMessages: result.payload.state.newMessagesInLastSync,
        trigger: auth.actorRole,
      },
    }).catch(() => {});

    const status =
      result.payload.state.lastSyncStatus === "ERROR" && !result.skipped
        ? 502
        : 200;
    return NextResponse.json(result, {
      status,
      headers: { "Cache-Control": "no-store, max-age=0" },
    });
  } catch (error) {
    console.error("[ADMIN_MAIL_SYNC_FAILED]", error);
    return NextResponse.json({ error: "MAIL_SYNC_FAILED" }, { status: 500 });
  }
}
