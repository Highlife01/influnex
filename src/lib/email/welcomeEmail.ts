import nodemailer from "nodemailer";
import type { SupportedLocale } from "@/lib/types/domain";

export interface WelcomeEmailPayload {
  toEmail: string;
  displayName: string;
  role: "CREATOR" | "ADVERTISER";
  locale?: SupportedLocale;
  cityName?: string;
  categoryName?: string;
}

export interface RenderedWelcomeEmail {
  subject: string;
  text: string;
  html: string;
}

function escapeHtml(raw: string): string {
  return raw
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

function extractFirstName(displayName: string, email: string): string {
  const trimmed = displayName.trim();
  if (trimmed) {
    return trimmed.split(/\s+/)[0] || trimmed;
  }
  const prefix = (email.split("@")[0] ?? "").trim();
  return prefix || "Hoş Geldiniz";
}

export function buildWelcomeEmailContent(
  input: WelcomeEmailPayload
): RenderedWelcomeEmail {
  const locale: SupportedLocale = input.locale === "en" ? "en" : "tr";
  const firstName = extractFirstName(input.displayName, input.toEmail);
  const escName = escapeHtml(firstName);
  const isCreator = input.role === "CREATOR";
  const panelUrl = isCreator
    ? `https://www.influnex.com.tr/${locale}/yayinci/panel`
    : `https://www.influnex.com.tr/${locale}/reklamveren/panel`;

  if (locale === "en") {
    const subject = isCreator
      ? `Welcome to InfluNex, ${firstName}! Your Creator Studio Is Ready`
      : `Welcome to InfluNex, ${firstName}! Launch Your First Campaign for Free`;
    const text = isCreator
      ? `Hi ${firstName},\n\nWelcome to InfluNex! We're excited to have you as one of our founding creators.\n\nNext 2 quick steps:\n1. Complete your public creator profile (city, category, social handle)\n2. Add your first Reels, Story, TikTok, YouTube, or UGC package — you always keep 85% net payout.\n\nOpen Your Creator Studio:\n${panelUrl}\n\nNeed help? Reply directly or reach us at info@influnex.com.tr / admin@influnex.com.tr.\n\nBest,\nThe InfluNex Team\nhttps://www.influnex.com.tr\n`
      : `Hi ${firstName},\n\nWelcome to InfluNex! Membership and campaign posting are 100% free.\n\nNext 2 quick steps:\n1. Explore verified influencers and UGC creators by city & category\n2. Launch a free campaign brief from your brand dashboard.\n\nOpen Your Brand Cockpit:\n${panelUrl}\n\nNeed help? Reply directly or reach us at info@influnex.com.tr / admin@influnex.com.tr.\n\nBest,\nThe InfluNex Team\nhttps://www.influnex.com.tr\n`;

    const html = `<!doctype html>
<html lang="en">
  <body style="margin:0;padding:0;background:#f8fafc;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Helvetica,Arial,sans-serif;color:#0f172a;">
    <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="padding:28px 12px;">
      <tr><td align="center">
        <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="max-width:600px;background:#fff;border:1px solid #e2e8f0;border-radius:16px;overflow:hidden;">
          <tr><td style="background:linear-gradient(135deg,#0f172a 0%,#1e1b4b 100%);padding:24px 28px;color:#fff;">
            <div style="font-size:20px;font-weight:800;">InfluNex</div>
            <div style="margin-top:4px;font-size:12px;color:#cbd5e1;">${isCreator ? "Founding Creator Welcome" : "Brand Account Welcome"}</div>
          </td></tr>
          <tr><td style="padding:28px;font-size:15px;line-height:1.65;color:#1e293b;">
            <p style="margin:0 0 14px;">Hi <strong>${escName}</strong>,</p>
            <p style="margin:0 0 18px;">${
              isCreator
                ? "Welcome to <strong>InfluNex</strong>! Complete your creator profile and add your service packages to keep 85% net payout on every completed collaboration."
                : "Welcome to <strong>InfluNex</strong>! Browse verified influencers and UGC creators or publish a free campaign brief today."
            }</p>
            <p style="margin:22px 0;">
              <a href="${panelUrl}" style="display:inline-block;padding:13px 24px;border-radius:10px;background:${isCreator ? "#059669" : "#4338ca"};color:#fff;font-size:14px;font-weight:700;text-decoration:none;">
                ${isCreator ? "Open Creator Studio &rarr;" : "Open Brand Dashboard &rarr;"}
              </a>
            </p>
            <p style="margin:18px 0 0;font-size:13px;color:#475569;border-top:1px solid #e2e8f0;padding-top:14px;">
              Support: <a href="mailto:info@influnex.com.tr" style="color:#4338ca;text-decoration:none;">info@influnex.com.tr</a> &bull;
              Admin: <a href="mailto:admin@influnex.com.tr" style="color:#4338ca;text-decoration:none;">admin@influnex.com.tr</a>
            </p>
          </td></tr>
        </table>
      </td></tr>
    </table>
  </body>
</html>`;
    return { subject, text, html };
  }

  // Turkish (Primary)
  const subject = isCreator
    ? `InfluNex'e Hoş Geldin ${firstName}! Kurucu Yayıncı Profilin Seni Bekliyor`
    : `InfluNex'e Hoş Geldiniz ${firstName}! İlk Kampanyanızı Ücretsiz Başlatın`;

  const locationContext =
    input.cityName || input.categoryName
      ? `${[input.cityName, input.categoryName].filter(Boolean).join(" • ")} alanında `
      : "";

  const text = isCreator
    ? `Merhaba ${firstName},\n\nInfluNex ailesine katıldığın için çok teşekkür ederiz — kurucu içerik üreticilerimizden biri olarak aramızda olmandan mutluluk duyuyoruz!\n\n${locationContext}Markaların seni kolayca keşfedip doğrudan iş birliği teklifi gönderebilmesi için 2 dakikalık iki basit adım kaldı:\n\n1. Kurucu Profilini Tamamla: Yayıncı panelinden kullanıcı adını, sosyal medya linkini ve kısa tanıtımını kaydet; profilin anında canlı vitrinde yayınlansın.\n2. İlk Hizmet Paketini Ekle: Instagram Reels, Story, TikTok, YouTube veya UGC paket fiyatını, teslim süreni ve revizyon hakkını kendin belirle (%85 net kazanç her zaman sende kalır; üyelik ve listeleme tamamen ücretsizdir).\n\nYayıncı Paneline Git:\n${panelUrl}\n\nHerhangi bir sorunda bu e-postayı doğrudan yanıtlayabilir ya da bize ulaşabilirsin:\n- Genel & Destek: info@influnex.com.tr\n- Yönetim & Doğrulama: admin@influnex.com.tr\n\nSevgiler,\nInfluNex Ekibi\nhttps://www.influnex.com.tr\n`
    : `Merhaba ${firstName},\n\nInfluNex'e hoş geldiniz! Üyelik, profil inceleme ve kampanya ilanı oluşturma markalar için tamamen ücretsizdir.\n\nHemen başlayabileceğiniz 2 adım:\n1. Influencer & UGC Keşfet: Şehir, kategori ve bütçenize uygun içerik üreticilerini inceleyin.\n2. Ücretsiz Kampanya İlanı Açın: Marka panelinizden çekim brief'inizi hazırlayıp güvenli ödeme akışıyla iş birliğini başlatın.\n\nReklamveren Paneline Git:\n${panelUrl}\n\nSorularınız veya özel kampanya desteği için bu e-postayı yanıtlayabilir ya da bize ulaşabilirsiniz:\n- Genel & İş Birliği: info@influnex.com.tr\n- Yönetim & Doğrulama: admin@influnex.com.tr\n\nSevgiler,\nInfluNex Ekibi\nhttps://www.influnex.com.tr\n`;

  const headerBg = isCreator
    ? "linear-gradient(135deg,#064e3b 0%,#0f172a 100%)"
    : "linear-gradient(135deg,#0f172a 0%,#1e1b4b 100%)";
  const accentBg = isCreator ? "#ecfdf5" : "#eef2ff";
  const accentBorder = isCreator ? "#a7f3d0" : "#c7d2fe";
  const accentText = isCreator ? "#065f46" : "#3730a3";
  const ctaBg = isCreator ? "#059669" : "#4338ca";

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
              <td style="background:${headerBg};padding:26px 28px;">
                <div style="font-size:20px;font-weight:800;letter-spacing:-0.02em;color:#ffffff;">
                  InfluNex
                </div>
                <div style="margin-top:4px;font-size:12px;color:#cbd5e1;">
                  ${isCreator ? "Kurucu İçerik Üreticisi Hoş Geldin Mesajı" : "Marka & Reklamveren Hoş Geldin Mesajı"}
                </div>
              </td>
            </tr>
            <tr>
              <td style="padding:28px;font-size:15px;line-height:1.65;color:#1e293b;">
                <p style="margin:0 0 14px;">Merhaba <strong>${escName}</strong>,</p>
                <p style="margin:0 0 16px;">
                  ${
                    isCreator
                      ? `<strong>InfluNex</strong> ailesine katıldığın için çok teşekkür ederiz — kurucu içerik üreticilerimizden biri olarak aramızda olmandan büyük mutluluk duyuyoruz!`
                      : `<strong>InfluNex</strong>'e hoş geldiniz! Üyelik, içerik üreticisi keşfi ve kampanya ilanı oluşturma markalar için tamamen ücretsizdir.`
                  }
                </p>

                <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="margin:18px 0;background-color:${accentBg};border:1px solid ${accentBorder};border-radius:12px;">
                  <tr>
                    <td style="padding:18px 20px;">
                      <div style="font-size:13px;font-weight:700;text-transform:uppercase;letter-spacing:0.04em;color:${accentText};margin-bottom:10px;">
                        ${isCreator ? "2 Dakikada Vitrinde Öne Çık" : "Hemen Başlayabileceğiniz 2 Adım"}
                      </div>
                      <ol style="margin:0;padding-left:18px;font-size:14px;line-height:1.7;color:#1e293b;">
                        ${
                          isCreator
                            ? `<li><strong>Kurucu Profilini Tamamla:</strong> Yayıncı panelinden kullanıcı adını, sosyal medya linkini ve kısa tanıtımını kaydet; profilin anında canlı vitrinde yayınlansın.</li>
                               <li><strong>İlk Hizmet Paketini Ekle:</strong> Reels, Story, TikTok, YouTube veya UGC paket fiyatını, teslim süreni ve revizyon hakkını kendin belirle (%85 net üretici payı her zaman sende kalır).</li>`
                            : `<li><strong>Doğru Üreticiyi Keşfet:</strong> Şehir, kategori ve bütçenize göre influencer ve UGC içerik üreticilerini inceleyin.</li>
                               <li><strong>Ücretsiz Kampanya İlanı Oluştur:</strong> Çekim brief'inizi dakikalar içinde hazırlayın, ödeme güvencesiyle güvenle çalışın.</li>`
                        }
                      </ol>
                    </td>
                  </tr>
                </table>

                <table role="presentation" cellspacing="0" cellpadding="0" style="margin:22px 0;">
                  <tr>
                    <td style="border-radius:10px;background-color:${ctaBg};">
                      <a href="${panelUrl}" style="display:inline-block;padding:13px 24px;font-size:14px;font-weight:700;color:#ffffff;text-decoration:none;">
                        ${isCreator ? "Yayıncı Paneline Git &rarr;" : "Reklamveren Paneline Git &rarr;"}
                      </a>
                    </td>
                  </tr>
                </table>

                <p style="margin:0 0 16px;font-size:14px;color:#334155;">
                  Herhangi bir sorunda veya destek ihtiyacında bu e-postayı doğrudan yanıtlayabilirsiniz.
                </p>

                <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="border-top:1px solid #e2e8f0;padding-top:16px;font-size:13px;color:#475569;">
                  <tr>
                    <td>
                      <p style="margin:0 0 6px;">
                        <strong>Genel &amp; Destek:</strong>
                        <a href="mailto:info@influnex.com.tr" style="color:#4338ca;text-decoration:none;">info@influnex.com.tr</a>
                      </p>
                      <p style="margin:0 0 14px;">
                        <strong>Yönetim &amp; Doğrulama:</strong>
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

export async function sendWelcomeEmailViaSmtp(
  input: WelcomeEmailPayload
): Promise<{ sent: boolean; messageId?: string; skippedReason?: string }> {
  const host = (
    process.env.INFLUNEX_SMTP_HOST || "mail.kurumsaleposta.com"
  ).trim();
  const port = Number(process.env.INFLUNEX_SMTP_PORT || "465");
  const user = (
    process.env.INFLUNEX_SMTP_USER || "info@influnex.com.tr"
  ).trim();
  const pass = (process.env.INFLUNEX_SMTP_PASS || "").trim();

  if (!pass) {
    return { sent: false, skippedReason: "SMTP_NOT_CONFIGURED" };
  }

  const rendered = buildWelcomeEmailContent(input);
  const transporter = nodemailer.createTransport({
    host,
    port,
    secure: port === 465,
    auth: { user, pass },
    connectionTimeout: 12_000,
    greetingTimeout: 12_000,
    socketTimeout: 15_000,
  });

  const info = await transporter.sendMail({
    from: `"InfluNex" <${user}>`,
    to: input.toEmail.trim(),
    replyTo: user,
    subject: rendered.subject,
    text: rendered.text,
    html: rendered.html,
  });

  // Notify admin@influnex.com.tr of the new real registration (non-fatal if skipped)
  const adminNotifyEmail = (
    process.env.INFLUNEX_SMTP_ADMIN_USER || "admin@influnex.com.tr"
  ).trim();
  if (
    adminNotifyEmail &&
    adminNotifyEmail.toLowerCase() !== input.toEmail.trim().toLowerCase()
  ) {
    await transporter
      .sendMail({
        from: `"InfluNex Bildirim" <${user}>`,
        to: adminNotifyEmail,
        subject: `Yeni Üye Kaydı: ${input.displayName || input.toEmail} (${input.role})`,
        text: `InfluNex platformuna yeni bir gerçek üye kaydoldu ve hoş geldin e-postası otomatik gönderildi.\n\nAd: ${input.displayName || "-"}\nE-posta: ${input.toEmail}\nRol: ${input.role}\nŞehir: ${input.cityName || "-"}\nKategori: ${input.categoryName || "-"}\n\nYönetim Paneli: https://www.influnex.com.tr/tr/yonetim\n`,
      })
      .catch(() => undefined);
  }

  return { sent: true, messageId: info.messageId };
}
