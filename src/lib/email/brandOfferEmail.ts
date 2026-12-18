import { COMPANY_INFO, SITE_CONTACT } from "@/lib/config/contact";
import { createSmtpTransporter, escapeHtml } from "@/lib/email/smtp";
import { getCompanyBankTransferInfo } from "@/lib/finance/bankTransferConfig";
import {
  calculateCommissionBreakdownWithRate,
  formatMinorUnits,
} from "@/lib/finance/commission";
import { formatCommissionPercent } from "@/lib/finance/creatorCommission";

function isValidEmail(value: unknown): value is string {
  if (typeof value !== "string") return false;
  const clean = value.trim();
  return clean.includes("@") && clean.includes(".") && !/\s/.test(clean);
}

interface LookupServices {
  firestore?: {
    collection?: (name: string) => {
      doc?: (id: string) => {
        get?: () => Promise<{
          exists?: boolean;
          data?: () => Record<string, unknown> | undefined;
        }>;
      };
    };
  };
  auth?: {
    getUser?: (uid: string) => Promise<{
      email?: string | null;
      displayName?: string | null;
    }>;
  };
}

export async function resolveNotificationEmail(
  services: LookupServices,
  uid: string,
  privateCollection:
    | "influnex_privateCreatorProfiles"
    | "influnex_advertiserProfiles"
): Promise<string | null> {
  const cleanUid = uid.trim();
  if (!cleanUid) return null;

  try {
    const db = services.firestore;
    if (typeof db?.collection === "function") {
      const privSnap = await Promise.resolve(
        db.collection(privateCollection)?.doc?.(cleanUid)?.get?.()
      ).catch(() => null);
      const privData = privSnap?.exists ? privSnap.data?.() : undefined;
      for (const key of ["privateEmail", "contactEmail", "email"] as const) {
        if (isValidEmail(privData?.[key])) {
          return String(privData?.[key]).trim().toLowerCase();
        }
      }

      const userSnap = await Promise.resolve(
        db.collection("influnex_users")?.doc?.(cleanUid)?.get?.()
      ).catch(() => null);
      const userEmail = userSnap?.exists ? userSnap.data?.()?.email : undefined;
      if (isValidEmail(userEmail)) {
        return userEmail.trim().toLowerCase();
      }
    }
  } catch {
    // fall through to Firebase Auth lookup
  }

  try {
    const authUser = await services.auth?.getUser?.(cleanUid);
    if (isValidEmail(authUser?.email)) {
      return authUser.email.trim().toLowerCase();
    }
  } catch {
    // ignore missing auth user
  }

  return null;
}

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
  sourceChannel?: "MARKETPLACE" | "CREATOR_INVITE";
}

export async function sendBrandOfferAdminEmail(
  payload: BrandOfferAdminNotification
): Promise<{ sent: boolean }> {
  const smtp = createSmtpTransporter("admin");
  if (!smtp) return { sent: false };
  const fromAddress = smtp.user || SITE_CONTACT.adminEmail;
  const offerText = formatMinorUnits(payload.proposedPriceMinorUnits, "TRY", "tr");
  const floorText =
    payload.categoryFloorMinorUnits > 0
      ? formatMinorUnits(payload.categoryFloorMinorUnits, "TRY", "tr")
      : "Belirlenmemiş";
  const isCreatorInvite = payload.sourceChannel === "CREATOR_INVITE";
  const channelLabel = isCreatorInvite
    ? "Yayıncı Davet Linki (Kendi Markanı Getir)"
    : "Pazaryeri Profil Sayfası";

  const subject = `${isCreatorInvite ? "[Yayıncı Daveti] " : ""}Yeni Özel Marka Teklifi (${payload.offerCode}): ${payload.advertiserBrandName} → ${payload.creatorDisplayName} (${offerText})`;
  const text = [
    `Yeni bir özel marka teklifi yönetici onayı bekliyor.`,
    ``,
    `Teklif Kodu: ${payload.offerCode}`,
    `Kanal: ${channelLabel}`,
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
    ${isCreatorInvite ? `<p style="display:inline-block;padding:4px 10px;border-radius:999px;background:#d1fae5;color:#065f46;font-size:12px;font-weight:700">Yayıncı Daveti — Kendi Markanı Getir</p>` : ""}
    <p>Bir marka özel fiyat teklifi gönderdi ve yönetici değerlendirmenizi bekliyor:</p>
    <ul>
      <li><strong>Kanal:</strong> ${escapeHtml(channelLabel)}</li>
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

export async function sendBrandOfferApprovedToCreatorEmail(payload: {
  toEmail: string;
  offerCode: string;
  creatorDisplayName: string;
  advertiserBrandName: string;
  categoryNameTr: string;
  agreedPriceMinorUnits: number;
  commissionBps: number;
  deliveryDays: number;
  brief: string;
  adminNote?: string;
}): Promise<{ sent: boolean }> {
  const smtp = createSmtpTransporter("admin");
  if (!smtp) return { sent: false };
  const fromAddress = smtp.user || SITE_CONTACT.adminEmail;
  const breakdown = calculateCommissionBreakdownWithRate(
    payload.agreedPriceMinorUnits,
    payload.commissionBps,
    "TRY"
  );
  const grossText = formatMinorUnits(payload.agreedPriceMinorUnits, "TRY", "tr");
  const netText = formatMinorUnits(breakdown.creatorNetPayoutMinorUnits, "TRY", "tr");
  const commPct = formatCommissionPercent(breakdown.commissionBps);
  const payoutPct = formatCommissionPercent(breakdown.creatorPayoutBps);
  const panelUrl = "https://www.influnex.com.tr/tr/yayinci/panel";

  const subject = `Onaylanan Yeni İş Birliği Teklifi (${payload.offerCode}): ${payload.advertiserBrandName} — Net Kazancınız ${netText}`;
  const text = [
    `Merhaba ${payload.creatorDisplayName},`,
    ``,
    `${payload.advertiserBrandName} markasından gelen ve InfluNex yönetimi tarafından onaylanan yeni bir iş birliği teklifiniz var.`,
    ``,
    `Teklif Kodu: ${payload.offerCode}`,
    `Kategori: ${payload.categoryNameTr}`,
    `Teklif Tutarı: ${grossText}`,
    `Sizin Net Kazancınız (%${payoutPct} • Komisyon %${commPct}): ${netText}`,
    `Teslim Süresi: ${payload.deliveryDays} gün`,
    payload.adminNote ? `Yönetici Notu: ${payload.adminNote}` : "",
    `Brief: ${payload.brief}`,
    ``,
    `Teklifi hemen kabul edip Peteks emanet ödeme adımını başlatmak için:`,
    panelUrl,
  ]
    .filter(Boolean)
    .join("\n");

  const html = `<div style="font-family:system-ui,-apple-system,sans-serif;line-height:1.5;color:#0f172a;max-width:600px">
    <h2 style="margin:0 0 12px">Yeni Onaylı İş Birliği Teklifi (${escapeHtml(payload.offerCode)})</h2>
    <p>Merhaba <strong>${escapeHtml(payload.creatorDisplayName)}</strong>,</p>
    <p><strong>${escapeHtml(payload.advertiserBrandName)}</strong> markasından gelen ve yönetici onayından geçen yeni bir teklifiniz yayıncı onayınızı bekliyor:</p>
    <ul>
      <li><strong>Kategori:</strong> ${escapeHtml(payload.categoryNameTr)}</li>
      <li><strong>Teklif Tutarı:</strong> ${escapeHtml(grossText)}</li>
      <li><strong>Tahmini Net Kazancınız (%${escapeHtml(payoutPct)} • %${escapeHtml(commPct)} komisyon):</strong> <span style="color:#047857;font-weight:700">${escapeHtml(netText)}</span></li>
      <li><strong>Teslim Süresi:</strong> ${payload.deliveryDays} gün</li>
    </ul>
    ${payload.adminNote ? `<p><strong>Yönetici Notu:</strong> ${escapeHtml(payload.adminNote)}</p>` : ""}
    <p><strong>Brief:</strong> ${escapeHtml(payload.brief)}</p>
    <p><a href="${panelUrl}" style="display:inline-block;padding:10px 18px;background:#059669;color:#fff;border-radius:10px;text-decoration:none;font-weight:700">Yayıncı Panelinde Yanıtla</a></p>
  </div>`;

  await smtp.transporter.sendMail({
    from: `"InfluNex Teklif" <${fromAddress}>`,
    to: payload.toEmail,
    subject,
    text,
    html,
  });
  return { sent: true };
}

export async function sendBrandOfferAcceptedToAdvertiserEmail(payload: {
  toEmail: string;
  offerCode: string;
  orderCode: string;
  advertiserBrandName: string;
  creatorDisplayName: string;
  creatorUsername: string;
  agreedPriceMinorUnits: number;
  deliveryDays: number;
}): Promise<{ sent: boolean }> {
  const smtp = createSmtpTransporter("admin");
  if (!smtp) return { sent: false };
  const fromAddress = smtp.user || SITE_CONTACT.adminEmail;
  const amountText = formatMinorUnits(payload.agreedPriceMinorUnits, "TRY", "tr");
  const bank = getCompanyBankTransferInfo();
  const panelUrl = "https://www.influnex.com.tr/tr/reklamveren/panel";

  const paymentLinesText = bank.configured
    ? [
        `Ödeme Bilgileri (Açıklamaya ${payload.orderCode} yazınız):`,
        `Alıcı: ${bank.legalTitle}`,
        `Banka: ${bank.bankName}`,
        `IBAN: ${bank.formattedIban}`,
      ].join("\n")
    : [
        `Ödeme & Kurumsal IBAN Desteği:`,
        `Alıcı Unvan: ${COMPANY_INFO.legalTitle}`,
        `Şirket IBAN / havale talimatı için destek hattımız: ${SITE_CONTACT.phoneDisplay} • ${SITE_CONTACT.email}`,
      ].join("\n");

  const paymentHtml = bank.configured
    ? `<div style="background:#f0fdf4;border:1px solid #bbf7d0;border-radius:12px;padding:14px;margin:14px 0">
        <p style="margin:0 0 6px;font-weight:700;color:#065f46">Havale / EFT / FAST Ödeme Bilgileri</p>
        <p style="margin:2px 0"><strong>Alıcı:</strong> ${escapeHtml(bank.legalTitle)}</p>
        <p style="margin:2px 0"><strong>Banka:</strong> ${escapeHtml(bank.bankName)}</p>
        <p style="margin:2px 0;font-family:monospace;font-weight:700">${escapeHtml(bank.formattedIban)}</p>
        <p style="margin:6px 0 0;font-size:12px;color:#047857">Açıklamaya mutlaka sipariş kodunu yazınız: <strong>${escapeHtml(payload.orderCode)}</strong></p>
      </div>`
    : `<div style="background:#eff6ff;border:1px solid #bfdbfe;border-radius:12px;padding:14px;margin:14px 0">
        <p style="margin:0 0 6px;font-weight:700;color:#1e3a8a">Kurumsal Ödeme & IBAN Desteği</p>
        <p style="margin:2px 0"><strong>Şirket:</strong> ${escapeHtml(COMPANY_INFO.legalTitle)}</p>
        <p style="margin:2px 0">Sipariş kodunuzla (${escapeHtml(payload.orderCode)}) ödeme bilgisini almak için: <strong>${escapeHtml(SITE_CONTACT.phoneDisplay)}</strong> • ${escapeHtml(SITE_CONTACT.email)}</p>
      </div>`;

  const subject = `Teklifiniz Kabul Edildi (${payload.orderCode}) — ${payload.creatorDisplayName} ile İş Birliği Başlıyor`;
  const text = [
    `Merhaba ${payload.advertiserBrandName},`,
    ``,
    `${payload.offerCode} kodlu özel teklifiniz ${payload.creatorDisplayName} (@${payload.creatorUsername}) tarafından kabul edildi.`,
    ``,
    `Sipariş Kodu: ${payload.orderCode}`,
    `Toplam Tutar: ${amountText}`,
    `Teslim Süresi: ${payload.deliveryDays} gün`,
    ``,
    paymentLinesText,
    ``,
    `Havale yaptıktan sonra dekont referans numaranızı panelinizden bildirmeniz yeterlidir:`,
    panelUrl,
  ].join("\n");

  const html = `<div style="font-family:system-ui,-apple-system,sans-serif;line-height:1.5;color:#0f172a;max-width:600px">
    <h2 style="margin:0 0 12px">Teklifiniz Kabul Edildi! (${escapeHtml(payload.orderCode)})</h2>
    <p>Merhaba <strong>${escapeHtml(payload.advertiserBrandName)}</strong>,</p>
    <p><strong>${escapeHtml(payload.offerCode)}</strong> kodlu özel teklifiniz <strong>${escapeHtml(payload.creatorDisplayName)} (@${escapeHtml(payload.creatorUsername)})</strong> tarafından kabul edildi.</p>
    <ul>
      <li><strong>Sipariş Kodu:</strong> ${escapeHtml(payload.orderCode)}</li>
      <li><strong>Toplam Tutar:</strong> ${escapeHtml(amountText)}</li>
      <li><strong>Teslim Süresi:</strong> ${payload.deliveryDays} gün</li>
    </ul>
    ${paymentHtml}
    <p><a href="${panelUrl}" style="display:inline-block;padding:10px 18px;background:#4f46e5;color:#fff;border-radius:10px;text-decoration:none;font-weight:700">Reklamveren Panelinde Ödeme Bildir</a></p>
  </div>`;

  await smtp.transporter.sendMail({
    from: `"InfluNex Sipariş" <${fromAddress}>`,
    to: payload.toEmail,
    subject,
    text,
    html,
  });
  return { sent: true };
}

export async function sendBrandOfferRejectedToAdvertiserEmail(payload: {
  toEmail: string;
  offerCode: string;
  advertiserBrandName: string;
  creatorDisplayName: string;
  rejectedBy: "ADMIN" | "CREATOR";
  note?: string;
}): Promise<{ sent: boolean }> {
  const smtp = createSmtpTransporter("admin");
  if (!smtp) return { sent: false };
  const fromAddress = smtp.user || SITE_CONTACT.adminEmail;
  const actorText =
    payload.rejectedBy === "ADMIN"
      ? "yönetici değerlendirmesi sonucu"
      : `${payload.creatorDisplayName} tarafından`;

  const subject = `Teklif Güncellemesi (${payload.offerCode}): ${payload.creatorDisplayName}`;
  const text = [
    `Merhaba ${payload.advertiserBrandName},`,
    ``,
    `${payload.offerCode} kodlu özel teklifiniz ${actorText} uygun görülmedi.`,
    payload.note ? `Not: ${payload.note}` : "",
    ``,
    `Diğer içerik üreticilerini incelemek veya farklı bir bütçeyle yeni teklif göndermek için:`,
    `https://www.influnex.com.tr/tr/influencer`,
  ]
    .filter(Boolean)
    .join("\n");

  const html = `<div style="font-family:system-ui,-apple-system,sans-serif;line-height:1.5;color:#0f172a;max-width:600px">
    <h2 style="margin:0 0 12px">Teklif Durum Güncellemesi (${escapeHtml(payload.offerCode)})</h2>
    <p>Merhaba <strong>${escapeHtml(payload.advertiserBrandName)}</strong>,</p>
    <p><strong>${escapeHtml(payload.offerCode)}</strong> kodlu özel teklifiniz ${escapeHtml(actorText)} uygun görülmedi.</p>
    ${payload.note ? `<p><strong>Not:</strong> ${escapeHtml(payload.note)}</p>` : ""}
    <p><a href="https://www.influnex.com.tr/tr/influencer" style="display:inline-block;padding:10px 18px;background:#0f172a;color:#fff;border-radius:10px;text-decoration:none;font-weight:700">Diğer Üreticileri Keşfet</a></p>
  </div>`;

  await smtp.transporter.sendMail({
    from: `"InfluNex Teklif" <${fromAddress}>`,
    to: payload.toEmail,
    subject,
    text,
    html,
  });
  return { sent: true };
}
