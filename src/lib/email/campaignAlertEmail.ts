import { formatMinorUnits } from "@/lib/finance/commission";
import { getInfluNexAdminServices } from "@/lib/firebase/admin";
import { INFLUNEX_TENANT_ID } from "@/lib/firebase/isolation";
import { createSmtpTransporter, escapeHtml } from "@/lib/email/smtp";
import type { CampaignRecord } from "@/lib/types/domain";

export interface CampaignCreatorMatch {
  creatorId: string;
  creatorUsername: string;
  creatorDisplayName: string;
  email: string;
  matchScore: number;
}

export interface CampaignAlertDispatchResult {
  attempted: number;
  sent: number;
  failed: number;
  skippedReason?: string;
}

function isValidEmailAddress(raw: unknown): raw is string {
  return (
    typeof raw === "string" &&
    raw.trim().length >= 5 &&
    raw.includes("@") &&
    !raw.endsWith(".local") &&
    !raw.includes("example.com")
  );
}

function firstValidEmail(...candidates: unknown[]): string {
  for (const cand of candidates) {
    if (isValidEmailAddress(cand)) {
      return cand.trim();
    }
  }
  return "";
}

export function buildFundedCampaignAlertEmail(input: {
  campaign: CampaignRecord;
  creatorDisplayName: string;
  creatorUsername: string;
}): { subject: string; text: string; html: string } {
  const { campaign, creatorDisplayName, creatorUsername } = input;
  const approvedBudgetMinor =
    campaign.fundedAmountMinorUnits && campaign.fundedAmountMinorUnits > 0
      ? campaign.fundedAmountMinorUnits
      : campaign.budgetMinorUnits;
  const budgetLabel = formatMinorUnits(
    approvedBudgetMinor,
    campaign.currency || "TRY"
  );
  const codeLabel = campaign.campaignCode || campaign.id;
  const primaryCampaignPlatform = campaign.requestedPlatforms?.[0] || "INSTAGRAM";
  const dashboardUrl = "https://www.influnex.com.tr/tr/yayinci/panel";

  const subject = `Bütçesi Onaylı Kampanya: ${campaign.brandName} — ${campaign.title} (${budgetLabel})`;

  const text = `Merhaba ${creatorDisplayName || `@${creatorUsername}`},\n\nKategoriniz veya şehrinizle eşleşen yeni bir ön ödemeli kampanyanın bütçesi banka kontrolünden geçerek onaylandı.\n\n- Marka: ${campaign.brandName}\n- Kampanya: ${campaign.title}\n- Kod: ${codeLabel}\n- Kanal: ${primaryCampaignPlatform}\n- Güvenceli Bütçe: ${budgetLabel}\n\nBütçesi Onaylı kampanyalarda bütçe zaten platform güvencesindedir; teklifiniz onaylandığında iş teslimi sonrası %85 hakedişiniz bekletilmeden IBAN'ınıza aktarılır.\n\nHemen teklif göndermek için:\n${dashboardUrl}\n\nSevgiler,\nInfluNex Ekibi\nhttps://www.influnex.com.tr\n`;

  const html = `<!doctype html>
<html lang="tr">
  <head>
    <meta charset="utf-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1.0" />
    <title>${escapeHtml(subject)}</title>
  </head>
  <body style="margin:0;padding:0;background-color:#f8fafc;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Helvetica,Arial,sans-serif;color:#0f172a;">
    <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="padding:28px 12px;">
      <tr>
        <td align="center">
          <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="max-width:600px;background-color:#ffffff;border:1px solid #e2e8f0;border-radius:16px;overflow:hidden;">
            <tr>
              <td style="background:linear-gradient(135deg,#0f172a 0%,#065f46 100%);padding:24px 28px;color:#ffffff;">
                <div style="font-size:20px;font-weight:800;">InfluNex</div>
                <div style="margin-top:4px;font-size:12px;color:#d1fae5;">Bütçesi Onaylı Yeni Kampanya Fırsatı</div>
              </td>
            </tr>
            <tr>
              <td style="padding:28px;font-size:15px;line-height:1.65;color:#1e293b;">
                <p style="margin:0 0 14px;">Merhaba <strong>${escapeHtml(creatorDisplayName || `@${creatorUsername}`)}</strong>,</p>
                <p style="margin:0 0 16px;">Profilinizle eşleşen yeni bir <strong>Ön Ödemeli Kampanya</strong>nın bütçesi banka onayından geçerek yayına açıldı.</p>
                <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="margin:18px 0;background-color:#ecfdf5;border:1px solid #a7f3d0;border-radius:12px;">
                  <tr>
                    <td style="padding:18px 20px;font-size:14px;line-height:1.7;color:#064e3b;">
                      <div><strong>Marka:</strong> ${escapeHtml(campaign.brandName)}</div>
                      <div><strong>Kampanya:</strong> ${escapeHtml(campaign.title)}</div>
                      <div><strong>Kanal / Kod:</strong> ${escapeHtml(primaryCampaignPlatform)} • ${escapeHtml(codeLabel)}</div>
                      <div><strong>Onaylı Bütçe:</strong> <span style="font-weight:800;">${escapeHtml(budgetLabel)}</span></div>
                    </td>
                  </tr>
                </table>
                <p style="margin:0 0 18px;font-size:13px;color:#475569;">
                  Ön ödemeli kampanyalarda bütçe şimdiden platform güvencesindedir. Teklifiniz onaylandığında %85 hakedişiniz teslimat sonrasında güvenle IBAN'ınıza aktarılır.
                </p>
                <p style="margin:22px 0;">
                  <a href="${dashboardUrl}" style="display:inline-block;padding:13px 24px;border-radius:10px;background-color:#059669;color:#ffffff;font-size:14px;font-weight:700;text-decoration:none;">Yayıncı Panelinden Teklif Ver &rarr;</a>
                </p>
                <p style="margin:18px 0 0;font-size:13px;color:#475569;border-top:1px solid #e2e8f0;padding-top:14px;">
                  InfluNex • <a href="https://www.influnex.com.tr" style="color:#059669;text-decoration:none;">www.influnex.com.tr</a>
                </p>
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

export async function findMatchingCreatorsForCampaign(
  campaign: CampaignRecord,
  maxRecipients = 50
): Promise<CampaignCreatorMatch[]> {
  const db = getInfluNexAdminServices().firestore;

  const [publicSnap, privateSnap, usersSnap] = await Promise.all([
    db.collection("influnex_publicCreatorProfiles").get(),
    db.collection("influnex_privateCreatorProfiles").get(),
    db.collection("influnex_users").get(),
  ]);

  const privateByCreatorId = new Map<string, Record<string, unknown>>();
  for (const doc of privateSnap.docs) {
    privateByCreatorId.set(doc.id, (doc.data() as Record<string, unknown>) || {});
  }

  const userByUid = new Map<string, Record<string, unknown>>();
  for (const doc of usersSnap.docs) {
    userByUid.set(doc.id, (doc.data() as Record<string, unknown>) || {});
  }

  const scored: CampaignCreatorMatch[] = [];
  const seenEmails = new Set<string>();

  for (const doc of publicSnap.docs) {
    const raw = (doc.data() as Record<string, unknown>) || {};
    if (raw.tenantId && raw.tenantId !== INFLUNEX_TENANT_ID) continue;
    if (raw.status !== "APPROVED") continue;

    const creatorId = String(raw.id || doc.id);
    const ownerUid = String(raw.ownerUid || creatorId);
    const priv =
      privateByCreatorId.get(creatorId) || privateByCreatorId.get(ownerUid);
    const userDoc = userByUid.get(ownerUid) || userByUid.get(creatorId);

    const email = firstValidEmail(
      priv?.privateEmail,
      priv?.email,
      userDoc?.email
    );
    if (!email) continue;

    const normalizedEmail = email.toLowerCase();
    if (seenEmails.has(normalizedEmail)) continue;

    const cat = String(raw.categorySlug || raw.primaryCategory || "");
    const city = String(raw.citySlug || "");
    const primaryPlatform = String(raw.platform || "");
    const platforms = Array.isArray(raw.platforms)
      ? raw.platforms.map((p) => String(p))
      : [primaryPlatform];

    let score = 0;
    const catSlugs = Array.isArray(raw.categorySlugs)
      ? raw.categorySlugs.map((s) => String(s))
      : [];
    if (
      campaign.categorySlug &&
      (cat === campaign.categorySlug || catSlugs.includes(campaign.categorySlug))
    ) {
      score += 3;
    }
    if (
      campaign.targetCitySlug &&
      (campaign.targetCitySlug === "turkiye" || city === campaign.targetCitySlug)
    ) {
      score += 1;
    }
    const requestedPlatforms = Array.isArray(campaign.requestedPlatforms)
      ? campaign.requestedPlatforms
      : [];
    if (
      requestedPlatforms.some(
        (p) => primaryPlatform === p || platforms.includes(p)
      )
    ) {
      score += 2;
    }

    if (score <= 0) continue;

    seenEmails.add(normalizedEmail);
    scored.push({
      creatorId,
      creatorUsername: String(raw.username || creatorId),
      creatorDisplayName: String(raw.displayName || raw.username || "Üretici"),
      email,
      matchScore: score,
    });
  }

  return scored
    .sort((a, b) => b.matchScore - a.matchScore)
    .slice(0, Math.max(1, maxRecipients));
}

export async function notifyMatchingCreatorsOfFundedCampaign(
  campaign: CampaignRecord
): Promise<CampaignAlertDispatchResult> {
  if (
    campaign.fundingModel !== "PREPAID" ||
    campaign.fundingStatus !== "FUNDED"
  ) {
    return {
      attempted: 0,
      sent: 0,
      failed: 0,
      skippedReason: "CAMPAIGN_NOT_FUNDED",
    };
  }

  const smtp = createSmtpTransporter("info");
  if (!smtp) {
    return {
      attempted: 0,
      sent: 0,
      failed: 0,
      skippedReason: "SMTP_NOT_CONFIGURED",
    };
  }

  let matches: CampaignCreatorMatch[] = [];
  try {
    matches = await findMatchingCreatorsForCampaign(campaign);
  } catch (err) {
    console.error("[FUNDED_CAMPAIGN_MATCH_LOOKUP_FAILED]", err);
    return {
      attempted: 0,
      sent: 0,
      failed: 0,
      skippedReason: "MATCH_LOOKUP_FAILED",
    };
  }

  if (matches.length === 0) {
    return {
      attempted: 0,
      sent: 0,
      failed: 0,
      skippedReason: "NO_MATCHING_CREATORS",
    };
  }

  let sent = 0;
  let failed = 0;
  const BATCH_SIZE = 5;

  for (let i = 0; i < matches.length; i += BATCH_SIZE) {
    const batch = matches.slice(i, i + BATCH_SIZE);
    const results = await Promise.allSettled(
      batch.map((creator) => {
        const rendered = buildFundedCampaignAlertEmail({
          campaign,
          creatorDisplayName: creator.creatorDisplayName,
          creatorUsername: creator.creatorUsername,
        });
        return smtp.transporter.sendMail({
          from: `"InfluNex" <${smtp.user}>`,
          to: creator.email,
          replyTo: "admin@influnex.com.tr",
          subject: rendered.subject,
          text: rendered.text,
          html: rendered.html,
        });
      })
    );

    for (const res of results) {
      if (res.status === "fulfilled") sent += 1;
      else failed += 1;
    }
  }

  return {
    attempted: matches.length,
    sent,
    failed,
  };
}
