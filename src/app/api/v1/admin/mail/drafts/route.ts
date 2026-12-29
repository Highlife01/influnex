import { NextResponse } from "next/server";
import { z } from "zod";
import { verifyAdminMailRequest } from "@/lib/email/mailAuth";
import {
  deleteMailDraft,
  listMailDrafts,
  upsertMailDraft,
} from "@/lib/email/mailStore";
import { sanitizeMailHtml } from "@/lib/email/sanitizeMail";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const draftSchema = z.object({
  id: z.string().trim().min(1).max(100),
  to: z.string().trim().max(1000).default(""),
  cc: z.string().trim().max(1000).default(""),
  bcc: z.string().trim().max(1000).default(""),
  subject: z.string().trim().max(300).default(""),
  htmlBody: z.string().max(100_000).default(""),
  textBody: z.string().max(60_000).default(""),
  inReplyTo: z.string().trim().max(300).optional(),
  references: z.array(z.string().trim().max(300)).max(20).optional(),
});

export async function GET(req: Request) {
  const auth = await verifyAdminMailRequest(req);
  if (!auth.allowed) {
    return NextResponse.json({ error: auth.error }, { status: auth.status });
  }
  try {
    const drafts = await listMailDrafts();
    return NextResponse.json(
      { drafts },
      { headers: { "Cache-Control": "no-store, max-age=0" } }
    );
  } catch (error) {
    console.error("[ADMIN_MAIL_DRAFTS_LIST_FAILED]", error);
    return NextResponse.json(
      { error: "DRAFTS_UNAVAILABLE" },
      { status: 500 }
    );
  }
}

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
  const parsed = draftSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: "INVALID_DRAFT", details: parsed.error.flatten() },
      { status: 400 }
    );
  }

  try {
    const saved = await upsertMailDraft({
      ...parsed.data,
      htmlBody: sanitizeMailHtml(parsed.data.htmlBody),
    });
    return NextResponse.json({ draft: saved });
  } catch (error) {
    console.error("[ADMIN_MAIL_DRAFT_SAVE_FAILED]", error);
    return NextResponse.json({ error: "DRAFT_SAVE_FAILED" }, { status: 500 });
  }
}

export async function DELETE(req: Request) {
  const auth = await verifyAdminMailRequest(req);
  if (!auth.allowed) {
    return NextResponse.json({ error: auth.error }, { status: auth.status });
  }
  const id = (new URL(req.url).searchParams.get("id") || "").trim();
  if (!id || id.length > 100) {
    return NextResponse.json({ error: "INVALID_DRAFT_ID" }, { status: 400 });
  }
  try {
    await deleteMailDraft(id);
    return NextResponse.json({ ok: true });
  } catch (error) {
    console.error("[ADMIN_MAIL_DRAFT_DELETE_FAILED]", error);
    return NextResponse.json(
      { error: "DRAFT_DELETE_FAILED" },
      { status: 500 }
    );
  }
}
