import { NextResponse } from "next/server";
import { z } from "zod";
import { applyMessageAction } from "@/lib/email/imapClient";
import { verifyAdminMailRequest } from "@/lib/email/mailAuth";
import { recordApiMutationAudit } from "@/lib/security/apiGuard";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const actionSchema = z.object({
  folder: z.string().trim().min(1).max(120).default("inbox"),
  uids: z.array(z.number().int().positive()).min(1).max(50),
  action: z.enum(["seen", "unseen", "flag", "unflag", "move", "delete"]),
  destination: z.string().trim().min(1).max(120).optional(),
});

export async function POST(req: Request) {
  const auth = await verifyAdminMailRequest(req);
  if (!auth.allowed) {
    return NextResponse.json({ error: auth.error }, { status: auth.status });
  }

  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "INVALID_JSON" }, { status: 400 });
  }
  const parsed = actionSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: "INVALID_ACTION_PAYLOAD", details: parsed.error.flatten() },
      { status: 400 }
    );
  }

  try {
    const result = await applyMessageAction(parsed.data);
    await recordApiMutationAudit({
      endpoint: "/api/v1/admin/mail/messages/action",
      actorUid: auth.actorUid,
      actorRole: "ADMIN",
      action: `MAIL_ACTION_${parsed.data.action.toUpperCase()}`,
      metadata: {
        folder: parsed.data.folder,
        count: result.processed,
        destination: parsed.data.destination || null,
      },
    }).catch(() => {});
    if (!result.ok) {
      return NextResponse.json(
        { error: "MAIL_ACTION_FAILED" },
        { status: 502 }
      );
    }
    return NextResponse.json(result);
  } catch (error) {
    console.error("[ADMIN_MAIL_ACTION_FAILED]", error);
    return NextResponse.json(
      { error: "MAIL_ACTION_FAILED" },
      { status: 502 }
    );
  }
}
