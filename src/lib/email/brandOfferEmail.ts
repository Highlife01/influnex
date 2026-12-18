import { SITE_CONTACT } from "@/lib/config/contact";
import { createSmtpTransporter, escapeHtml } from "@/lib/email/smtp";
import { formatMinorUnits } from "@/lib/finance/commission";

export interface BrandOfferAdminNotification {
  offerCode: string;
  advertiserBrandName: string;
  creatorDisplayName: string;
  creatorUsername: string;
  categoryNameTr: string;
  categoryFloorMinorUnits: number;
  proposedPriceMinorUnits: number;
  deliveryDays: number;
  brief: string;
}

export async function sendBrandOfferAdminEmail(
  payload: BrandOfferAdminNotification
): Promise<{ sent: boolean }> {
  const smtp = createSmtpTransporter("admin");
  if (!smtp) {
    return { sent: false };
  }
  const fromAddress = smtp.user || SITE_CONTACT.adminEmail;
  const offerText = formatMinorUnits(payload.proposedPriceMinorUnits, "TRY", "tr");
  const floorText =
    payload.categoryFloorMinorUnits > 0
      ? formatMinorUnits(payload.categoryFloorMinorUnits, "TRY", "tr")
      : "Belirlenmemiş";

  const subject = `Yeni Özel Marka Teklifi (${payload.offerCode}): ${payload.advertiserBrandName} → ${payload.creatorDisplayName} (${offerText})`;
  const text = [
    `Yeni bir özel marka teklifi yönetici onayı bekliyor.`,
    ``,
    `Teklif Kodu: ${payload.offerCode}`,
    `Marka: ${payload.advertiserBrandName}`,
    `Influencer: ${payload.creatorDisplayName} (@${payload.creatorUsername})`,
    `Kategori: ${payload.categoryNameTr} (Taban: ${floorText})`,
    `Marka Teklifi: ${offerText}`,
    `Teslim Süresi: ${payload.deliveryDays} gün`,
    `Brief: ${payload.brief}`,
    ``,
    `Değerlendirmek için: https://www.influnex.com.tr/tr/yonetim?tab=offers`,
  ].join("\n");

  const html = `<div style="font-family:system-ui,-apple-system,sans-serif;line-height:1.5;color:#0f172a;max-width:600px">
    <h2 style="margin:0 0 12px">Yeni Özel Marka Teklifi (${escapeHtml(payload.offerCode)})</h2>
    <p>Bir marka özel fiyat teklifi gönderdi ve yönetici değerlendirmenizi bekliyor:</p>
    <ul>
      <li><strong>Marka:</strong> ${escapeHtml(payload.advertiserBrandName)}</li>
      <li><strong>Influencer:</strong> ${escapeHtml(payload.creatorDisplayName)} (@${escapeHtml(payload.creatorUsername)})</li>
      <li><strong>Kategori:</strong> ${escapeHtml(payload.categoryNameTr)} (Taban: ${escapeHtml(floorText)})</li>
      <li><strong>Teklif Tutarı:</strong> ${escapeHtml(offerText)}</li>
      <li><strong>Teslim Süresi:</strong> ${payload.deliveryDays} gün</li>
    </ul>
    <p><strong>Brief:</strong> ${escapeHtml(payload.brief)}</p>
    <p><a href="https://www.influnex.com.tr/tr/yonetim?tab=offers" style="display:inline-block;padding:10px 18px;background:#4f46e5;color:#fff;border-radius:10px;text-decoration:none;font-weight:700">Yönetim Panelinde İncele</a></p>
  </div>`;

  await smtp.transporter.sendMail({
    from: `"InfluNex Teklif" <${fromAddress}>`,
    to: SITE_CONTACT.adminEmail,
    subject,
    text,
    html,
  });
  return { sent: true };
}
