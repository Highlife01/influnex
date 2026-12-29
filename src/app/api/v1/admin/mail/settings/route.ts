import { NextResponse } from "next/server";
import { z } from "zod";
import { verifyAdminMailRequest } from "@/lib/email/mailAuth";
import { getMailSettings, saveMailSettings } from "@/lib/email/mailStore";
import { BUILT_IN_MAIL_TEMPLATES } from "@/lib/email/mailTemplates";
import { sanitizeMailHtml } from "@/lib/email/sanitizeMail";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const templateSchema = z.object({
  id: z.string().trim().min(1).max(80),
  name: z.string().trim().min(1).max(120),
  subject: z.string().trim().max(240),
  htmlBody: z.string().max(40_000),
  category: z.string().trim().min(1).max(40).default("Özel"),
});

const settingsSchema = z.object({
  signatureHtml: z.string().max(20_000),
  appendSignature: z.boolean().default(true),
  customTemplates: z.array(templateSchema).max(25).default([]),
});

export async function GET(req: Request) {
  const auth = await verifyAdminMailRequest(req);
  if (!auth.allowed) {
    return NextResponse.json({ error: auth.error }, { status: auth.status });
  }
  try {
    const settings = await getMailSettings();
    return NextResponse.json(
      {
        settings,
        builtInTemplates: BUILT_IN_MAIL_TEMPLATES,
      },
      { headers: { "Cache-Control": "no-store, max-age=0" } }
    );
  } catch (error) {
    console.error("[ADMIN_MAIL_SETTINGS_GET_FAILED]", error);
    return NextResponse.json(
      { error: "SETTINGS_UNAVAILABLE" },
      { status: 500 }
    );
  }
}

export async function PUT(req: Request) {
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
  const parsed = settingsSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: "INVALID_SETTINGS", details: parsed.error.flatten() },
      { status: 400 }
    );
  }
  try {
    const saved = await saveMailSettings({
      signatureHtml: sanitizeMailHtml(parsed.data.signatureHtml),
      appendSignature: parsed.data.appendSignature,
      customTemplates: parsed.data.customTemplates.map((tpl) => ({
        ...tpl,
        htmlBody: sanitizeMailHtml(tpl.htmlBody),
      })),
    });
    return NextResponse.json({
      settings: saved,
      builtInTemplates: BUILT_IN_MAIL_TEMPLATES,
    });
  } catch (error) {
    console.error("[ADMIN_MAIL_SETTINGS_SAVE_FAILED]", error);
    return NextResponse.json(
      { error: "SETTINGS_SAVE_FAILED" },
      { status: 500 }
    );
  }
}
