import { createSmtpTransporter, escapeHtml } from "@/lib/email/smtp";
import { formatMinorUnits } from "@/lib/finance/commission";
import type { CurrencyCode, SupportedLocale } from "@/lib/types/domain";

export interface ProposalNotificationEmailPayload {
  toEmail: string;
  advertiserName?: string;
  brandName: string;
  campaignTitle: string;
  campaignId: string;
  proposalId: string;
  creatorDisplayName: string;
  creatorUsername: string;
  priceMinorUnits: number;
  currency: CurrencyCode;
  deliveryDays: number;
  pitchMessage: string;
  locale?: SupportedLocale;
}

export interface RenderedProposalNotificationEmail {
  subject: string;
  text: string;
  html: string;
}

export interface AdvertiserNotificationTarget {
  toEmail: string;
  advertiserName: string;
}

function isValidEmailAddress(value: unknown): value is string {
  if (typeof value !== "string") return false;
  const clean = value.trim();
  return clean.includes("@") && clean.includes(".") && !/\s/.test(clean);
}

function extractDocField(
  snap: unknown,
  field: string
): unknown {
  if (!snap || typeof snap !== "object") return undefined;
  const rec = snap as {
    exists?: boolean;
    data?: () => Record<string, unknown> | undefined;
    get?: (name: string) => unknown;
  };
  if (rec.exists === false) return undefined;
  const data = typeof rec.data === "function" ? rec.data() : undefined;
  if (data && field in data) return data[field];
  if (typeof rec.get === "function") return rec.get(field);
  return undefined;
}

export async function resolveAdvertiserNotificationTarget(
  services: {
    firestore?: {
      collection?: (name: string) => {
        doc?: (id: string) => { get?: () => Promise<unknown> };
      };
    };
    auth?: {
      getUser?: (uid: string) => Promise<{
        email?: string | null;
        displayName?: string | null;
      }>;
    };
  },
  advertiserId: string
): Promise<AdvertiserNotificationTarget | null> {
  const uid = advertiserId.trim();
  if (!uid) return null;

  let resolvedEmail = "";
  let resolvedName = "";

  try {
    const db = services.firestore;
    if (typeof db?.collection === "function") {
      const userSnap = await db
        .collection("influnex_users")
        ?.doc?.(uid)
        ?.get?.()
        .catch(() => null);
      const userEmail = extractDocField(userSnap, "email");
      const userDisplayName = extractDocField(userSnap, "displayName");
      if (isValidEmailAddress(userEmail)) {
        resolvedEmail = userEmail.trim().toLowerCase();
      }
      if (typeof userDisplayName === "string" && userDisplayName.trim()) {
        resolvedName = userDisplayName.trim();
      }

      if (!resolvedEmail) {
        const advSnap = await db
          .collection("influnex_advertiserProfiles")
          ?.doc?.(uid)
          ?.get?.()
          .catch(() => null);
        for (const key of ["privateEmail", "contactEmail", "email"] as const) {
          const candidate = extractDocField(advSnap, key);
          if (isValidEmailAddress(candidate)) {
            resolvedEmail = candidate.trim().toLowerCase();
            break;
          }
        }
        if (!resolvedName) {
          const company =
            extractDocField(advSnap, "companyName") ||
            extractDocField(advSnap, "brandName");
          if (typeof company === "string" && company.trim()) {
            resolvedName = company.trim();
          }
        }
      }
    }
  } catch {
    // Fall through to Firebase Auth lookup
  }

  if (!resolvedEmail && typeof services.auth?.getUser === "function") {
    try {
      const authUser = await services.auth.getUser(uid);
      if (isValidEmailAddress(authUser?.email)) {
        resolvedEmail = authUser.email.trim().toLowerCase();
      }
      if (!resolvedName && typeof authUser?.displayName === "string") {
        resolvedName = authUser.displayName.trim();
      }
    } catch {
      // Advertiser UID may be synthetic or inaccessible in tests
    }
  }

  if (!resolvedEmail) return null;
  return { toEmail: resolvedEmail, advertiserName: resolvedName };
}

export function buildProposalNotificationEmailContent(
  input: ProposalNotificationEmailPayload
): RenderedProposalNotificationEmail {
  const locale: SupportedLocale = input.locale === "en" ? "en" : "tr";
  const formattedPrice = formatMinorUnits(
    input.priceMinorUnits,
    input.currency || "TRY"
  );
  const greetingName = input.advertiserName?.trim() || input.brandName.trim() || "Marka Yetkilisi";
  const cleanHandle = input.creatorUsername.replace(/^@/, "").trim();
  const dashboardUrl = `https://www.influnex.com.tr/${locale}/reklamveren/panel`;
  const creatorProfileUrl =
    locale === "en"
      ? `https://www.influnex.com.tr/en/creators/${encodeURIComponent(cleanHandle)}`
      : `https://www.influnex.com.tr/tr/influencer/${encodeURIComponent(cleanHandle)}`;

  if (locale === "en") {
    const subject = `New Campaign Proposal: ${input.creatorDisplayName} (@${cleanHandle}) — ${input.brandName}`;
    const text = `Hello ${greetingName},\n\nA creator submitted a new proposal for your campaign "${input.campaignTitle}".\n\n- Creator: ${input.creatorDisplayName} (@${cleanHandle})\n- Profile: ${creatorProfileUrl}\n- Proposed Price: ${formattedPrice}\n- Delivery Window: ${input.deliveryDays} days\n- Message: "${input.pitchMessage}"\n\nReview and accept this proposal from your Brand Dashboard:\n${dashboardUrl}\n\nBest,\nInfluNex Admin Team (admin@influnex.com.tr)\nhttps://www.influnex.com.tr\n`;

    const html = `<!doctype html>
<html lang="en">
  <head>
    <meta charset="utf-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1.0" />
    <title>${escapeHtml(subject)}</title>
  </head>
  <body style="margin:0;padding:0;background-color:#f8fafc;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Helvetica,Arial,sans-serif;color:#0f172a;">
    <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="padding:28px 12px;">
      <tr><td align="center">
        <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="max-width:600px;background-color:#ffffff;border:1px solid #e2e8f0;border-radius:16px;overflow:hidden;">
          <tr><td style="background:linear-gradient(135deg,#0f172a 0%,#1e1b4b 100%);padding:24px 28px;color:#ffffff;">
            <div style="font-size:20px;font-weight:800;">InfluNex</div>
            <div style="margin-top:4px;font-size:12px;color:#cbd5e1;">New Campaign Proposal Notification</div>
          </td></tr>
          <tr><td style="padding:28px;font-size:15px;line-height:1.65;color:#1e293b;">
            <p style="margin:0 0 14px;">Hello <strong>${escapeHtml(greetingName)}</strong>,</p>
            <p style="margin:0 0 16px;"><strong>${escapeHtml(input.creatorDisplayName)}</strong> (@${escapeHtml(cleanHandle)}) submitted a new proposal to your campaign <strong>${escapeHtml(input.campaignTitle)}</strong>.</p>
            <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="margin:18px 0;background-color:#eef2ff;border:1px solid #c7d2fe;border-radius:12px;">
              <tr><td style="padding:16px 20px;font-size:14px;line-height:1.7;">
                <div><strong>Creator:</strong> <a href="${creatorProfileUrl}" style="color:#4338ca;text-decoration:none;">${escapeHtml(input.creatorDisplayName)} (@${escapeHtml(cleanHandle)})</a></div>
                <div><strong>Proposed Price:</strong> ${escapeHtml(formattedPrice)}</div>
                <div><strong>Delivery Time:</strong> ${input.deliveryDays} days</div>
                <div style="margin-top:8px;"><strong>Creator Pitch:</strong><br />${escapeHtml(input.pitchMessage)}</div>
              </td></tr>
            </table>
            <p style="margin:22px 0;">
              <a href="${dashboardUrl}" style="display:inline-block;padding:13px 24px;border-radius:10px;background-color:#4338ca;color:#ffffff;font-size:14px;font-weight:700;text-decoration:none;">Review Proposal &rarr;</a>
            </p>
            <p style="margin:18px 0 0;font-size:13px;color:#475569;border-top:1px solid #e2e8f0;padding-top:14px;">
              Admin Support: <a href="mailto:admin@influnex.com.tr" style="color:#4338ca;text-decoration:none;">admin@influnex.com.tr</a>
            </p>
          </td></tr>
        </table>
      </td></tr>
    </table>
  </body>
</html>`;
    return { subject, text, html };
  }

  const subject = `Kampanyanıza Yeni Teklif: ${input.creatorDisplayName} (@${cleanHandle}) — ${input.brandName}`;
  const text = `Merhaba ${greetingName},\n\n"${input.campaignTitle}" kampanyanıza yeni bir içerik üreticisi teklifi geldi.\n\n- İçerik Üreticisi: ${input.creatorDisplayName} (@${cleanHandle})\n- Profil Bağlantısı: ${creatorProfileUrl}\n- Teklif Tutarı: ${formattedPrice}\n- Teslim Süresi: ${input.deliveryDays} gün\n- Üretici Mesajı: "${input.pitchMessage}"\n\nTeklifi incelemek ve onaylamak için Reklamveren Paneline gidin:\n${dashboardUrl}\n\nHerhangi bir sorunuzda bu e-postayı yanıtlayabilir veya admin@influnex.com.tr adresinden bize ulaşabilirsiniz.\n\nSevgiler,\nInfluNex Yönetimi\nhttps://www.influnex.com.tr\n`;

  const html = `<!doctype html>
<html lang="tr">
  <head>
    <meta charset="utf-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1.0" />
    <title>${escapeHtml(subject)}</title>
  </head>
  <body style="margin:0;padding:0;background-color:#f8fafc;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Helvetica,Arial,sans-serif;color:#0f172a;">
    <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="background-color:#f8fafc;padding:28px 12px;">
      <tr>
        <td align="center">
          <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="max-width:600px;background-color:#ffffff;border:1px solid #e2e8f0;border-radius:16px;overflow:hidden;">
            <tr>
              <td style="background:linear-gradient(135deg,#0f172a 0%,#1e1b4b 100%);padding:26px 28px;">
                <div style="font-size:20px;font-weight:800;letter-spacing:-0.02em;color:#ffffff;">
                  InfluNex
                </div>
                <div style="margin-top:4px;font-size:12px;color:#cbd5e1;">
                  Kampanya Teklifi Bildirimi
                </div>
              </td>
            </tr>
            <tr>
              <td style="padding:28px;font-size:15px;line-height:1.65;color:#1e293b;">
                <p style="margin:0 0 14px;">Merhaba <strong>${escapeHtml(greetingName)}</strong>,</p>
                <p style="margin:0 0 16px;">
                  <strong>${escapeHtml(input.campaignTitle)}</strong> kampanyanıza
                  <strong>${escapeHtml(input.creatorDisplayName)}</strong>
                  (<a href="${creatorProfileUrl}" style="color:#4338ca;text-decoration:none;">@${escapeHtml(cleanHandle)}</a>)
                  tarafından yeni bir iş birliği teklifi gönderildi.
                </p>

                <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="margin:18px 0;background-color:#eef2ff;border:1px solid #c7d2fe;border-radius:12px;">
                  <tr>
                    <td style="padding:18px 20px;font-size:14px;line-height:1.7;color:#1e293b;">
                      <div style="font-size:12px;font-weight:700;text-transform:uppercase;letter-spacing:0.04em;color:#3730a3;margin-bottom:8px;">
                        Teklif Özeti
                      </div>
                      <div><strong>Üretici:</strong> ${escapeHtml(input.creatorDisplayName)} (@${escapeHtml(cleanHandle)})</div>
                      <div><strong>Teklif Tutarı:</strong> <span style="font-weight:800;color:#059669;">${escapeHtml(formattedPrice)}</span></div>
                      <div><strong>Teslim Süresi:</strong> ${input.deliveryDays} gün</div>
                      <div style="margin-top:10px;padding-top:10px;border-top:1px solid #c7d2fe;">
                        <strong>Üreticinin Notu:</strong><br />
                        <span style="color:#334155;">${escapeHtml(input.pitchMessage)}</span>
                      </div>
                    </td>
                  </tr>
                </table>

                <table role="presentation" cellspacing="0" cellpadding="0" style="margin:22px 0;">
                  <tr>
                    <td style="border-radius:10px;background-color:#4338ca;">
                      <a href="${dashboardUrl}" style="display:inline-block;padding:13px 24px;font-size:14px;font-weight:700;color:#ffffff;text-decoration:none;">
                        Teklifi İncele ve Onayla &rarr;
                      </a>
                    </td>
                  </tr>
                </table>

                <p style="margin:0 0 16px;font-size:13px;color:#475569;">
                  Teklifi onayladığınızda sipariş odası açılır ve iş tamamlanana kadar ödeme güvence altında tutulur.
                </p>

                <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="border-top:1px solid #e2e8f0;padding-top:16px;font-size:13px;color:#475569;">
                  <tr>
                    <td>
                      <p style="margin:0 0 8px;">
                        <strong>Yönetim &amp; Destek:</strong>
                        <a href="mailto:admin@influnex.com.tr" style="color:#4338ca;text-decoration:none;">admin@influnex.com.tr</a>
                      </p>
                      <p style="margin:0;color:#0f172a;">
                        Sevgiler,<br />
                        <strong>InfluNex Ekibi</strong><br />
                        <a href="https://www.influnex.com.tr" style="color:#4338ca;text-decoration:none;">www.influnex.com.tr</a>
                      </p>
                    </td>
                  </tr>
                </table>
              </td>
            </tr>
          </table>
        </td>
      </tr>
    </table>
  </body>
</html>`;

  return { subject, text, html };
}

export async function sendProposalNotificationViaSmtp(
  input: ProposalNotificationEmailPayload
): Promise<{
  sent: boolean;
  fromEmail?: string;
  messageId?: string;
  skippedReason?: string;
}> {
  if (!isValidEmailAddress(input.toEmail)) {
    return { sent: false, skippedReason: "ADVERTISER_EMAIL_MISSING" };
  }

  const smtp = createSmtpTransporter("admin");
  if (!smtp) {
    return { sent: false, skippedReason: "SMTP_NOT_CONFIGURED" };
  }

  const { transporter, user } = smtp;
  const rendered = buildProposalNotificationEmailContent(input);

  const info = await transporter.sendMail({
    from: `"InfluNex" <${user}>`,
    to: input.toEmail.trim(),
    replyTo: user,
    subject: rendered.subject,
    text: rendered.text,
    html: rendered.html,
  });

  return { sent: true, fromEmail: user, messageId: info.messageId };
}
