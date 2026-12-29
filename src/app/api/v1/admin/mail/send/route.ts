import { NextResponse } from "next/server";
import nodemailer from "nodemailer";
import { z } from "zod";
import { appendSentMessage } from "@/lib/email/imapClient";
import { verifyAdminMailRequest } from "@/lib/email/mailAuth";
import { deleteMailDraft } from "@/lib/email/mailStore";
import {
  htmlToPlainPreview,
  sanitizeMailHtml,
  textToMailHtml,
} from "@/lib/email/sanitizeMail";
import { createSmtpTransporter } from "@/lib/email/smtp";
import { recordApiMutationAudit } from "@/lib/security/apiGuard";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const MAX_TOTAL_ATTACHMENT_BYTES = 10 * 1024 * 1024; // 10 MiB

const attachmentSchema = z.object({
  filename: z.string().trim().min(1).max(140),
  contentType: z.string().trim().min(1).max(120),
  contentBase64: z.string().min(1).max(14_000_000),
});

const sendSchema = z.object({
  to: z.string().trim().min(3).max(2000),
  cc: z.string().trim().max(2000).optional(),
  bcc: z.string().trim().max(2000).optional(),
  subject: z.string().trim().min(1).max(300),
  htmlBody: z.string().max(150_000).optional(),
  textBody: z.string().max(100_000).optional(),
  inReplyTo: z.string().trim().max(300).optional(),
  references: z.array(z.string().trim().max(300)).max(20).optional(),
  draftId: z.string().trim().max(100).optional(),
  attachments: z.array(attachmentSchema).max(5).default([]),
});

function parseRecipientList(raw?: string): string[] {
  if (!raw) return [];
  return raw
    .split(/[,;\n]+/)
    .map((item) => item.trim())
    .filter((item) => /^[^\s@<>]+@[^\s@<>]+\.[^\s@<>]+$/.test(item) || /<[^\s@<>]+@[^\s@<>]+\.[^\s@<>]+>/.test(item));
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
  const parsed = sendSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: "INVALID_MAIL_PAYLOAD", details: parsed.error.flatten() },
      { status: 400 }
    );
  }

  const toList = parseRecipientList(parsed.data.to);
  const ccList = parseRecipientList(parsed.data.cc);
  const bccList = parseRecipientList(parsed.data.bcc);
  if (toList.length === 0) {
    return NextResponse.json(
      { error: "VALID_RECIPIENT_REQUIRED" },
      { status: 400 }
    );
  }

  let totalBytes = 0;
  const decodedAttachments = [];
  for (const att of parsed.data.attachments) {
    const cleanFilename = att.filename.replace(/[\r\n"\\/]/g, "_").slice(0, 140);
    const content = Buffer.from(att.contentBase64, "base64");
    totalBytes += content.length;
    if (totalBytes > MAX_TOTAL_ATTACHMENT_BYTES) {
      return NextResponse.json(
        { error: "ATTACHMENTS_TOO_LARGE" },
        { status: 413 }
      );
    }
    decodedAttachments.push({
      filename: cleanFilename,
      contentType: att.contentType,
      content,
    });
  }

  const smtp = createSmtpTransporter("info");
  if (!smtp) {
    return NextResponse.json(
      { error: "SMTP_NOT_CONFIGURED" },
      { status: 503 }
    );
  }

  const html = parsed.data.htmlBody?.trim()
    ? sanitizeMailHtml(parsed.data.htmlBody)
    : textToMailHtml(parsed.data.textBody || "");
  const text = (
    parsed.data.textBody?.trim() || htmlToPlainPreview(html, 30_000)
  ).trim();

  const mailOptions = {
    from: `"InfluNex" <${smtp.user}>`,
    to: toList.join(", "),
    ...(ccList.length > 0 ? { cc: ccList.join(", ") } : {}),
    ...(bccList.length > 0 ? { bcc: bccList.join(", ") } : {}),
    subject: parsed.data.subject,
    html,
    text,
    ...(parsed.data.inReplyTo ? { inReplyTo: parsed.data.inReplyTo } : {}),
    ...(parsed.data.references && parsed.data.references.length > 0
      ? { references: parsed.data.references }
      : {}),
    ...(decodedAttachments.length > 0
      ? { attachments: decodedAttachments }
      : {}),
  };

  try {
    const info = await smtp.transporter.sendMail(mailOptions);

    // Best-effort copy into IMAP Sent folder so webmail & desktop clients stay in sync.
    let savedToSent = false;
    try {
      const mimeTx = nodemailer.createTransport({
        streamTransport: true,
        newline: "windows",
        buffer: true,
      });
      const compiled = await mimeTx.sendMail({
        ...mailOptions,
        ...(info.messageId ? { messageId: info.messageId } : {}),
      });
      if (Buffer.isBuffer(compiled.message)) {
        savedToSent = await appendSentMessage(compiled.message);
      }
    } catch {
      // non-fatal
    }

    if (parsed.data.draftId) {
      await deleteMailDraft(parsed.data.draftId).catch(() => {});
    }

    await recordApiMutationAudit({
      endpoint: "/api/v1/admin/mail/send",
      actorUid: auth.actorUid,
      actorRole: "ADMIN",
      action: "MAIL_SENT",
      metadata: {
        toCount: toList.length,
        ccCount: ccList.length,
        bccCount: bccList.length,
        attachmentCount: decodedAttachments.length,
        savedToSent,
        messageId: info.messageId || null,
      },
    }).catch(() => {});

    return NextResponse.json({
      ok: true,
      messageId: info.messageId || null,
      savedToSent,
    });
  } catch (error) {
    console.error("[ADMIN_MAIL_SEND_FAILED]", error);
    return NextResponse.json({ error: "MAIL_SEND_FAILED" }, { status: 502 });
  }
}
