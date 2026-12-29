import { COMPANY_INFO, SITE_CONTACT } from "@/lib/config/contact";
import type { MailTemplateRecord } from "./mailboxTypes";

export const DEFAULT_SIGNATURE_HTML = `<div style="margin-top:18px;padding-top:12px;border-top:1px solid #e2e8f0;font-family:system-ui,-apple-system,Segoe UI,Roboto,sans-serif;font-size:12px;color:#475569;line-height:1.5;">
  <strong style="color:#0f172a;font-size:13px;">InfluNex Ekibi</strong><br />
  <span style="color:#4f46e5;font-weight:600;">${COMPANY_INFO.displayTitle}</span><br />
  E-posta: <a href="mailto:${SITE_CONTACT.email}" style="color:#4338ca;text-decoration:none;">${SITE_CONTACT.email}</a> •
  Tel / WhatsApp: <a href="${SITE_CONTACT.telHref}" style="color:#047857;text-decoration:none;">${SITE_CONTACT.phoneDisplay}</a><br />
  Web: <a href="https://www.influnex.com.tr" style="color:#4338ca;text-decoration:none;">https://www.influnex.com.tr</a>
</div>`;

export const BUILT_IN_MAIL_TEMPLATES: MailTemplateRecord[] = [
  {
    id: "tpl-creator-welcome",
    category: "Influencer",
    name: "Kurucu İçerik Üreticisi Daveti",
    subject: "InfluNex Kurucu İçerik Üretici Daveti — %85 Net Kazanç",
    htmlBody: `<p>Merhaba,</p>
<p><strong>InfluNex</strong> markalarla doğrulanmış Instagram, TikTok, YouTube influencer ve UGC üreticilerini buluşturan yeni nesil reklam pazaryeridir.</p>
<ul>
  <li>Üyelik ve profil listeleme <strong>%100 ücretsizdir</strong>.</li>
  <li>Paket fiyatınızı kendiniz belirlersiniz ve tamamlanan işin <strong>%85'ini net</strong> alırsınız.</li>
</ul>
<p>Profilinizi hemen oluşturmak için: <a href="https://www.influnex.com.tr/tr/kayit">influnex.com.tr/tr/kayit</a></p>`,
  },
  {
    id: "tpl-bio-link",
    category: "Influencer",
    name: "Profil Linkini Biyografine Ekle",
    subject: "InfluNex Profil Linkiniz Hazır — Biyografinize Ekleyebilirsiniz",
    htmlBody: `<p>Merhaba,</p>
<p>InfluNex vitrin profiliniz yayında! Markaların size doğrudan iş birliği ve teklif gönderebilmesi için profil bağlantınızı Instagram, YouTube veya TikTok biyografinize eklemenizi öneririz.</p>
<p>Örnek bağlantı: <code>https://www.influnex.com.tr/tr/influencer/KULLANICI-ADINIZ</code></p>
<p>Herhangi bir güncelleme isterseniz bu e-postayı yanıtlamanız yeterlidir.</p>`,
  },
  {
    id: "tpl-video-tip",
    category: "Influencer",
    name: "Tanıtım Videosu Ekleme Önerisi",
    subject: "Daha Fazla Marka Teklifi İçin Profilinize Video Ekleyin",
    htmlBody: `<p>Merhaba,</p>
<p>Örnek Reels / TikTok / UGC videolarını profiline ekleyen içerik üreticileri markalardan çok daha hızlı teklif alıyor.</p>
<p>Örnek profil: <a href="https://www.influnex.com.tr/tr/influencer/guldkoc">influnex.com.tr/tr/influencer/guldkoc</a></p>
<p>Yayıncı panelinizden hemen video ekleyebilirsiniz: <a href="https://www.influnex.com.tr/tr/yayinci/panel">Yayıncı Paneli</a></p>`,
  },
  {
    id: "tpl-brand-intro",
    category: "Marka",
    name: "Marka Tanıtım & Ücretsiz Kampanya İlanı",
    subject: "Markanız İçin Şeffaf Influencer & UGC İş Birliği — InfluNex",
    htmlBody: `<p>Merhaba,</p>
<p>Markanızın satış ve bilinirliğini artıracak doğrulanmış Instagram, TikTok, YouTube influencer ve UGC üreticilerine <strong>ek ücret ödemeden</strong> ulaşabilirsiniz.</p>
<ul>
  <li>Ücretsiz marka web sitesi taraması & hazır brief: <a href="https://www.influnex.com.tr/tr/marka-tarama">influnex.com.tr/tr/marka-tarama</a></li>
  <li>Üyelik ve kampanya ilanı açma <strong>ücretsizdir</strong>.</li>
  <li>Ödeme içerik onaylanana kadar şirket güvencesindedir.</li>
</ul>
<p>Dilerseniz bütçe ve hedef kitlenizi yazın, size uygun aday listesini hemen iletelim.</p>`,
  },
  {
    id: "tpl-bank-transfer",
    category: "Ödeme",
    name: "Kurumsal Havale / EFT Talimatı",
    subject: "InfluNex Sipariş Ödeme ve Havale Talimatı",
    htmlBody: `<p>Merhaba,</p>
<p>İş birliği siparişiniz onaylanmıştır. Güncel kurumsal havale / EFT alıcı ve IBAN bilgilerine reklamveren panelinizdeki sipariş ekranından doğrudan ulaşabilirsiniz.</p>
<p>Ödeme sonrası dekontunuzu ve banka referans numaranızı panelden yüklediğinizde siparişiniz hemen başlatılacaktır.</p>`,
  },
  {
    id: "tpl-general-reply",
    category: "Destek",
    name: "Genel Kurumsal Yanıt",
    subject: "Talebiniz Hakkında — InfluNex Destek",
    htmlBody: `<p>Merhaba,</p>
<p>Mesajınız bize ulaştı. İlgili ekibimiz en kısa sürede detaylı dönüş yapacaktır.</p>
<p>Acil konular için WhatsApp hattımızdan da bize ulaşabilirsiniz: <a href="${SITE_CONTACT.whatsappUrl}">${SITE_CONTACT.phoneDisplay}</a></p>`,
  },
];
