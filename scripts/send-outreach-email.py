#!/usr/bin/env python3
"""
InfluNex Kurucu Influencer Davet E-Posta Aracı
- Kimlik bilgilerini yalnızca .env.local veya ortam değişkenlerinden okur (kodda şifre tutulmaz).
- Varsayılan olarak --dry-run (gönderimsiz önizleme) çalışır; gerçek gönderim için --send gerekir.
- JSONL gönderim günlüğü ile aynı adrese mükerrer gönderimi engeller.
- Uzun listelerde bağlantı yenileme (her 20 mailde bir), --sender rotate (info/admin dengeli dağıtım)
  ve kota/rate-limit korumasıyla güvenli devam ettirilebilir gönderim sağlar.
"""

from __future__ import annotations

import argparse
import csv
import html
import json
import os
import re
import smtplib
import ssl
import sys
import time
import uuid
from datetime import datetime, timezone
from email.message import EmailMessage
from email.utils import formataddr, formatdate, make_msgid
from pathlib import Path

ROOT_DIR = Path(__file__).resolve().parent.parent
DEFAULT_ENV_FILE = ROOT_DIR / ".env.local"
EMAIL_REGEX = re.compile(r"^[A-Za-z0-9._%+\-]+@[A-Za-z0-9.\-]+\.[A-Za-z]{2,}$")
GENERIC_NAMES = {"", "içerik üreticisi", "icerik ureticisi", "creator", "influencer"}
QUOTA_ERROR_MARKERS = (
    "quota",
    "rate limit",
    "too many",
    "exceeded",
    "limit reached",
    "daily",
    "hourly",
    "try again later",
)


def load_env_file(env_path: Path) -> None:
    if not env_path.exists():
        return
    for raw_line in env_path.read_text(encoding="utf-8").splitlines():
        line = raw_line.strip()
        if not line or line.startswith("#") or "=" not in line:
            continue
        key, value = line.split("=", 1)
        key = key.strip()
        value = value.strip().strip('"').strip("'")
        if key and key not in os.environ:
            os.environ[key] = value


def is_valid_email(address: str) -> bool:
    return bool(EMAIL_REGEX.match(address.strip()))


def build_creator_subject(
    clean_name: str,
    clean_category: str,
    variant_index: int,
) -> str:
    short_name = re.split(r"\s*[\-|]\s*", clean_name, maxsplit=1)[0].strip() or clean_name
    cat_part = f"{clean_category} " if clean_category else ""
    if clean_name.lower() not in GENERIC_NAMES:
        templates = [
            f"{short_name}, {cat_part}iş birlikleri için InfluNex kurucu daveti",
            f"{short_name}, markalardan doğrudan teklif almak ister misin?",
            f"InfluNex kurucu daveti — {short_name} ({clean_category or 'İçerik Üreticisi'})",
            f"{short_name} ile yeni nesil marka iş birlikleri — InfluNex",
            f"Ücretsiz vitrin profili ve %85 üretici payı daveti — {short_name}",
        ]
    else:
        templates = [
            "Marka iş birlikleri için kurucu içerik üreticisi daveti — InfluNex",
            "Ücretsiz vitrin profili ve %85 net kazanç — InfluNex'e davetlisiniz",
            "Doğrudan marka teklifleri almak ister misiniz? — InfluNex",
            "Influencer & UGC üreticileri için komisyonsuz üyelik — InfluNex",
            "Kurucu içerik üreticisi başvurunuz hakkında kısa davet — InfluNex",
        ]
    return templates[variant_index % len(templates)]


def build_brand_subject(
    brand_name: str,
    sector: str,
    variant_index: int,
) -> str:
    clean_brand = brand_name.strip() or "Markanız"
    sec_part = f"({sector.strip()}) " if sector.strip() else ""
    templates = [
        f"{clean_brand} x InfluNex | {sec_part}Influencer & UGC iş birlikleri",
        f"{clean_brand} için doğrudan influencer ve UGC üreticisi keşfi — InfluNex",
        f"{clean_brand} kampanyalarınızda %0 ajans aidatı — InfluNex daveti",
        f"Markanıza özel UGC ve Reels üreticileri — {clean_brand} | InfluNex",
    ]
    return templates[variant_index % len(templates)]


def build_invitation_email(
    *,
    recipient_email: str,
    name: str,
    platform: str,
    category: str,
    handle: str = "",
    sender_email: str = "info@influnex.com.tr",
    sender_name: str = "InfluNex",
    audience: str = "creator",
    website: str = "",
    variant_index: int = 0,
) -> EmailMessage:
    if audience == "brand":
        clean_brand = name.strip() or "Değerli Ekip"
        clean_sector = category.strip() or "perakende ve e-ticaret"
        clean_site = website.strip()
        subject = build_brand_subject(clean_brand, category, variant_index)
        site_note_plain = f" ({clean_site})" if clean_site else ""
        site_note_html = f" (<strong>{html.escape(clean_site)}</strong>)" if clean_site else ""

        plain_text = (
            f"Merhaba {clean_brand} Ekibi,\n\n"
            f"{clean_sector} alanındaki çalışmalarınızı{site_note_plain} inceledik. Markaları doğrulanmış Instagram, TikTok, YouTube "
            f"influencer'ları ve UGC içerik üreticileriyle buluşturan InfluNex (https://www.influnex.com.tr) platformumuzu paylaşmak istedik.\n\n"
            f"Markalar için öne çıkan avantajlar:\n"
            f"- Üyelik, profil inceleme ve kampanya ilanı açma tamamen ücretsiz (aylık aidat yok)\n"
            f"- Şeffaf bütçe ve telif kapsamı: Teslim süresi, revizyon hakkı ve reklam kullanım izni iş başlamadan netleşir\n"
            f"- Üretici profili ve başlangıç fiyatlarını doğrudan karşılaştırma imkânı\n\n"
            f"Markanız için ücretsiz kampanya ilanı oluşturmak veya üreticileri incelemek için:\n"
            f"https://www.influnex.com.tr/tr/kayit?role=ADVERTISER\n\n"
            f"Sorularınız veya özel kampanya desteği için bu e-postayı yanıtlayabilir ya da bize ulaşabilirsiniz:\n"
            f"- Genel & İş Birliği: info@influnex.com.tr\n"
            f"- Yönetim & Doğrulama: admin@influnex.com.tr\n\n"
            f"Bu tür bilgilendirmeleri almak istemiyorsanız kısaca yanıt vererek belirtmeniz yeterli, listemizden hemen çıkarırız.\n\n"
            f"Saygılarımızla,\n"
            f"InfluNex Ekibi\n"
            f"https://www.influnex.com.tr\n"
            f"info@influnex.com.tr | admin@influnex.com.tr\n"
        )

        html_body = f"""<!doctype html>
<html lang="tr">
  <head><meta charset="utf-8" /><meta name="viewport" content="width=device-width, initial-scale=1.0" /></head>
  <body style="margin:0;padding:0;background-color:#f8fafc;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Helvetica,Arial,sans-serif;color:#0f172a;">
    <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="background-color:#f8fafc;padding:28px 12px;">
      <tr><td align="center">
        <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="max-width:600px;background-color:#ffffff;border:1px solid #e2e8f0;border-radius:16px;overflow:hidden;">
          <tr><td style="background:linear-gradient(135deg,#0f172a 0%,#312e81 100%);padding:24px 28px;">
            <div style="font-size:20px;font-weight:800;color:#ffffff;">InfluNex</div>
            <div style="margin-top:4px;font-size:12px;color:#cbd5e1;">Markalar İçin Doğrulanmış Influencer &amp; UGC Pazaryeri</div>
          </td></tr>
          <tr><td style="padding:28px;font-size:15px;line-height:1.65;color:#1e293b;">
            <p style="margin:0 0 14px;">Merhaba <strong>{html.escape(clean_brand)}</strong> Ekibi,</p>
            <p style="margin:0 0 16px;"><strong>{html.escape(clean_sector)}</strong> alanındaki çalışmalarınızı{site_note_html} inceledik. Markaları doğrulanmış Instagram, TikTok, YouTube influencer&apos;ları ve UGC içerik üreticileriyle buluşturan <a href="https://www.influnex.com.tr" style="color:#4338ca;font-weight:600;text-decoration:none;">InfluNex</a> platformunu sizinle paylaşmak istedik.</p>
            <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="margin:18px 0;background-color:#f8fafc;border:1px solid #e2e8f0;border-radius:12px;">
              <tr><td style="padding:18px 20px;">
                <div style="font-size:13px;font-weight:700;text-transform:uppercase;letter-spacing:0.04em;color:#4338ca;margin-bottom:10px;">Markalar İçin Öne Çıkanlar</div>
                <ul style="margin:0;padding-left:18px;font-size:14px;line-height:1.7;color:#334155;">
                  <li><strong>%0 Üyelik ve İlan Ücreti:</strong> Kampanya ilanı açmak ve üreticileri incelemek ücretsizdir.</li>
                  <li><strong>Şeffaf Paket Fiyatları &amp; Telif:</strong> Teslim günü, revizyon hakkı ve reklam kullanım kapsamı önceden netleşir.</li>
                  <li><strong>Güvenli İş Akışı:</strong> İçerik onaylandığında ödeme serbest bırakılır, resmî #reklam mevzuatıyla uyumludur.</li>
                </ul>
              </td></tr>
            </table>
            <table role="presentation" cellspacing="0" cellpadding="0" style="margin:0 0 24px;">
              <tr><td style="border-radius:10px;background-color:#4338ca;">
                <a href="https://www.influnex.com.tr/tr/kayit?role=ADVERTISER" style="display:inline-block;padding:13px 24px;font-size:14px;font-weight:700;color:#ffffff;text-decoration:none;">Ücretsiz Marka Hesabı Aç &amp; İncele &rarr;</a>
              </td></tr>
            </table>
            <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="border-top:1px solid #e2e8f0;padding-top:18px;font-size:13px;color:#475569;">
              <tr><td>
                <p style="margin:0 0 6px;"><strong>Genel &amp; İş Birliği:</strong> <a href="mailto:info@influnex.com.tr" style="color:#4338ca;text-decoration:none;">info@influnex.com.tr</a></p>
                <p style="margin:0 0 12px;"><strong>Yönetim &amp; Doğrulama:</strong> <a href="mailto:admin@influnex.com.tr" style="color:#4338ca;text-decoration:none;">admin@influnex.com.tr</a></p>
                <p style="margin:0 0 12px;font-size:12px;color:#64748b;">Bu tür bilgilendirmeleri almak istemiyorsanız kısaca yanıt vererek belirtmeniz yeterli; listemizden hemen çıkarırız.</p>
                <p style="margin:0;color:#0f172a;">Saygılarımızla,<br /><strong>InfluNex Ekibi</strong> &bull; <a href="https://www.influnex.com.tr" style="color:#4338ca;text-decoration:none;">www.influnex.com.tr</a></p>
              </td></tr>
            </table>
          </td></tr>
        </table>
      </td></tr>
    </table>
  </body>
</html>"""

        msg = EmailMessage()
        msg["From"] = formataddr((sender_name, sender_email))
        msg["To"] = recipient_email.strip()
        msg["Reply-To"] = "info@influnex.com.tr"
        msg["Subject"] = subject
        msg["Date"] = formatdate(localtime=True)
        msg["Message-ID"] = make_msgid(idstring=uuid.uuid4().hex[:12], domain="influnex.com.tr")
        msg["List-Unsubscribe"] = "<mailto:info@influnex.com.tr?subject=Unsubscribe>"
        msg.set_content(plain_text, subtype="plain", charset="utf-8")
        msg.add_alternative(html_body, subtype="html", charset="utf-8")
        return msg

    clean_name = name.strip()
    short_name = re.split(r"\s*[\-|]\s*", clean_name, maxsplit=1)[0].strip() or clean_name
    is_personalized = clean_name.lower() not in GENERIC_NAMES
    clean_platform = platform.strip()
    clean_category = category.strip()
    clean_handle = handle.strip()
    handle_suffix = f" ({clean_handle})" if clean_handle else ""
    subject = build_creator_subject(clean_name, clean_category, variant_index)

    if is_personalized:
        greeting_plain = f"Merhaba {short_name},"
        greeting_html = f"Merhaba <strong>{html.escape(short_name)}</strong>,"
        plat_label = clean_platform or "sosyal medya"
        cat_label = clean_category or "dijital içerik"
        intro_plain = (
            f"{plat_label}{handle_suffix} üzerindeki {cat_label} içeriklerini inceledik ve yeni yayına aldığımız "
            f"InfluNex (https://www.influnex.com.tr) platformuna kurucu içerik üreticilerinden biri olarak davet etmek istedik."
        )
        intro_html = (
            f"<strong>{html.escape(plat_label + handle_suffix)}</strong> üzerindeki "
            f"<strong>{html.escape(cat_label)}</strong> içeriklerini inceledik ve yeni yayına aldığımız "
            f'<a href="https://www.influnex.com.tr" style="color:#4338ca;font-weight:600;text-decoration:none;">InfluNex</a> '
            f"platformuna kurucu içerik üreticilerinden biri olarak davet etmek istedik."
        )
    else:
        greeting_plain = "Merhaba,"
        greeting_html = "Merhaba,"
        intro_plain = (
            "Sosyal medya içeriklerinizi ve dijital çalışmalarınızı inceledik; yeni yayına aldığımız "
            "InfluNex (https://www.influnex.com.tr) platformuna kurucu içerik üreticilerinden biri olarak davet etmek istedik."
        )
        intro_html = (
            "Sosyal medya içeriklerinizi ve dijital çalışmalarınızı inceledik; yeni yayına aldığımız "
            '<a href="https://www.influnex.com.tr" style="color:#4338ca;font-weight:600;text-decoration:none;">InfluNex</a> '
            "platformuna kurucu içerik üreticilerinden biri olarak davet etmek istedik."
        )

    plain_text = (
        f"{greeting_plain}\n\n"
        f"{intro_plain}\n\n"
        f"InfluNex yayıncılar için neden farklı?\n"
        f"- Üyelik ve listeleme tamamen ücretsiz (aylık aidat veya abonelik yok)\n"
        f"- %85 net üretici kazancı (yalnızca tamamlanan işlerde %15 platform hizmet bedeli)\n"
        f"- Güvenli ödeme akışı: Marka ödemesi iş başlamadan kayıt altına alınır\n"
        f"- Tam kontrol sizde: Reels, Story, TikTok, YouTube veya UGC paket fiyatını, teslim süresini ve revizyon hakkını kendiniz belirlersiniz\n\n"
        f"Kurucu dönemde profilini oluşturan üreticiler kategori ve şehir vitrinlerinde öncelikli olarak öne çıkıyor.\n"
        f"Ücretsiz profilinizi 2 dakikada inceleyip açabilirsiniz:\n"
        f"https://www.influnex.com.tr/tr/kayit?role=CREATOR\n\n"
        f"Sorularınız veya iş birliği talepleriniz için bu e-postayı doğrudan yanıtlayabilir ya da aşağıdaki adreslerden bize ulaşabilirsiniz:\n"
        f"- Genel & İş Birliği: info@influnex.com.tr\n"
        f"- Yönetim & Doğrulama: admin@influnex.com.tr\n\n"
        f"Bu tür iş birliği davetlerini almak istemiyorsanız kısaca yanıt vererek belirtmeniz yeterli, listemizden hemen çıkarırız.\n\n"
        f"Sevgiler,\n"
        f"InfluNex Ekibi\n"
        f"https://www.influnex.com.tr\n"
        f"info@influnex.com.tr | admin@influnex.com.tr\n"
    )

    html_body = f"""<!doctype html>
<html lang="tr">
  <head>
    <meta charset="utf-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1.0" />
    <title>{html.escape(subject)}</title>
  </head>
  <body style="margin:0;padding:0;background-color:#f8fafc;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Helvetica,Arial,sans-serif;color:#0f172a;">
    <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="background-color:#f8fafc;padding:28px 12px;">
      <tr>
        <td align="center">
          <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="max-width:600px;background-color:#ffffff;border:1px solid #e2e8f0;border-radius:16px;overflow:hidden;">
            <tr>
              <td style="background:linear-gradient(135deg,#0f172a 0%,#1e1b4b 100%);padding:24px 28px;">
                <div style="font-size:20px;font-weight:800;letter-spacing:-0.02em;color:#ffffff;">
                  InfluNex
                </div>
                <div style="margin-top:4px;font-size:12px;color:#cbd5e1;">
                  Türkiye’nin Yeni Nesil Influencer &amp; UGC İş Birliği Platformu
                </div>
              </td>
            </tr>
            <tr>
              <td style="padding:28px;font-size:15px;line-height:1.65;color:#1e293b;">
                <p style="margin:0 0 14px;">{greeting_html}</p>
                <p style="margin:0 0 16px;">{intro_html}</p>

                <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="margin:18px 0;background-color:#f8fafc;border:1px solid #e2e8f0;border-radius:12px;">
                  <tr>
                    <td style="padding:18px 20px;">
                      <div style="font-size:13px;font-weight:700;text-transform:uppercase;letter-spacing:0.04em;color:#4338ca;margin-bottom:10px;">
                        InfluNex Yayıncılar İçin Neden Farklı?
                      </div>
                      <ul style="margin:0;padding-left:18px;font-size:14px;line-height:1.7;color:#334155;">
                        <li><strong>Üyelik ve listeleme tamamen ücretsiz:</strong> Aylık aidat veya abonelik ücreti yok.</li>
                        <li><strong>%85 net üretici kazancı:</strong> Yalnızca tamamlanan işlerde %15 platform hizmet bedeli uygulanır.</li>
                        <li><strong>Güvenli ödeme akışı:</strong> Marka ödemesi iş başlamadan kayıt altına alınır.</li>
                        <li><strong>Tam kontrol sizde:</strong> Reels, Story, TikTok, YouTube veya UGC paket fiyatını, teslim süresini ve revizyon hakkını kendiniz belirlersiniz.</li>
                      </ul>
                    </td>
                  </tr>
                </table>

                <p style="margin:0 0 22px;">
                  Kurucu dönemde profilini oluşturan üreticiler kategori ve şehir vitrinlerinde öncelikli olarak öne çıkıyor.
                  Ücretsiz profilinizi 2 dakikada inceleyip oluşturabilirsiniz:
                </p>

                <table role="presentation" cellspacing="0" cellpadding="0" style="margin:0 0 24px;">
                  <tr>
                    <td style="border-radius:10px;background-color:#4338ca;">
                      <a href="https://www.influnex.com.tr/tr/kayit?role=CREATOR" style="display:inline-block;padding:13px 24px;font-size:14px;font-weight:700;color:#ffffff;text-decoration:none;">
                        Ücretsiz Kurucu Profilini Oluştur &rarr;
                      </a>
                    </td>
                  </tr>
                </table>

                <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="border-top:1px solid #e2e8f0;padding-top:18px;font-size:13px;color:#475569;">
                  <tr>
                    <td>
                      <p style="margin:0 0 8px;">
                        Sorularınız veya iş birliği talepleriniz için bu e-postayı doğrudan yanıtlayabilir ya da bize ulaşabilirsiniz:
                      </p>
                      <p style="margin:0 0 6px;">
                        <strong>Genel &amp; İş Birliği:</strong>
                        <a href="mailto:info@influnex.com.tr" style="color:#4338ca;text-decoration:none;">info@influnex.com.tr</a>
                      </p>
                      <p style="margin:0 0 14px;">
                        <strong>Yönetim &amp; Doğrulama:</strong>
                        <a href="mailto:admin@influnex.com.tr" style="color:#4338ca;text-decoration:none;">admin@influnex.com.tr</a>
                      </p>
                      <p style="margin:0 0 14px;font-size:12px;color:#64748b;">
                        Bu tür iş birliği davetlerini almak istemiyorsanız kısaca yanıt vererek belirtmeniz yeterli; listemizden hemen çıkarırız.
                      </p>
                      <p style="margin:0;color:#0f172a;">
                        Sevgiler,<br />
                        <strong>InfluNex Ekibi</strong><br />
                        <a href="https://www.influnex.com.tr" style="color:#4338ca;text-decoration:none;">www.influnex.com.tr</a>
                        &nbsp;&bull;&nbsp;
                        <a href="mailto:info@influnex.com.tr" style="color:#475569;text-decoration:none;">info@influnex.com.tr</a>
                        &nbsp;&bull;&nbsp;
                        <a href="mailto:admin@influnex.com.tr" style="color:#475569;text-decoration:none;">admin@influnex.com.tr</a>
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
</html>
"""

    msg = EmailMessage()
    msg["From"] = formataddr((sender_name, sender_email))
    msg["To"] = recipient_email.strip()
    msg["Reply-To"] = "info@influnex.com.tr"
    msg["Subject"] = subject
    msg["Date"] = formatdate(localtime=True)
    msg["Message-ID"] = make_msgid(idstring=uuid.uuid4().hex[:12], domain="influnex.com.tr")
    msg["List-Unsubscribe"] = "<mailto:info@influnex.com.tr?subject=Unsubscribe>"
    msg.set_content(plain_text, subtype="plain", charset="utf-8")
    msg.add_alternative(html_body, subtype="html", charset="utf-8")
    return msg


def get_smtp_credentials(sender_alias: str) -> tuple[str, int, bool, str, str, str]:
    host = os.environ.get("INFLUNEX_SMTP_HOST", "mail.kurumsaleposta.com").strip()
    port = int(os.environ.get("INFLUNEX_SMTP_PORT", "465").strip())
    secure = os.environ.get("INFLUNEX_SMTP_SECURE", "true").strip().lower() != "false"

    if sender_alias == "admin":
        user = os.environ.get("INFLUNEX_SMTP_ADMIN_USER", "admin@influnex.com.tr").strip()
        password = os.environ.get("INFLUNEX_SMTP_ADMIN_PASS", "").strip()
        display = "InfluNex Ekibi"
    else:
        user = os.environ.get("INFLUNEX_SMTP_USER", "info@influnex.com.tr").strip()
        password = os.environ.get("INFLUNEX_SMTP_PASS", "").strip()
        display = "InfluNex"

    if not user or not password:
        raise RuntimeError(
            "SMTP kimlik bilgileri eksik. .env.local içinde INFLUNEX_SMTP_USER / INFLUNEX_SMTP_PASS tanımlayın."
        )
    return host, port, secure, user, password, display


def open_smtp_connection(host: str, port: int, secure: bool, user: str, password: str) -> smtplib.SMTP:
    ctx = ssl.create_default_context()
    if secure and port == 465:
        conn: smtplib.SMTP = smtplib.SMTP_SSL(host, port, timeout=25, context=ctx)
    else:
        conn = smtplib.SMTP(host, port, timeout=25)
        conn.ehlo()
        conn.starttls(context=ctx)
        conn.ehlo()
    conn.login(user, password)
    return conn


def load_suppressed_emails(paths: list[Path]) -> set[str]:
    suppressed: set[str] = set()
    for path in paths:
        if not path.exists():
            continue
        for raw_line in path.read_text(encoding="utf-8-sig", errors="ignore").splitlines():
            clean = raw_line.strip().lower()
            if clean and is_valid_email(clean):
                suppressed.add(clean)
    return suppressed


def load_sent_emails(log_path: Path | None) -> set[str]:
    sent: set[str] = set()
    if not log_path or not log_path.exists():
        return sent
    for line in log_path.read_text(encoding="utf-8").splitlines():
        if not line.strip():
            continue
        try:
            item = json.loads(line)
            if item.get("status") == "SENT" and item.get("email"):
                sent.add(str(item["email"]).strip().lower())
        except json.JSONDecodeError:
            continue
    return sent


def append_log(log_path: Path | None, record: dict[str, object]) -> None:
    if not log_path:
        return
    log_path.parent.mkdir(parents=True, exist_ok=True)
    with log_path.open("a", encoding="utf-8") as fh:
        fh.write(json.dumps(record, ensure_ascii=False) + "\n")
        fh.flush()


def is_quota_error(exc: Exception) -> bool:
    text = str(exc).lower()
    return any(marker in text for marker in QUOTA_ERROR_MARKERS)


class SmtpPool:
    def __init__(self, aliases: list[str], reconnect_every: int = 20) -> None:
        self.aliases = list(aliases)
        self.reconnect_every = max(5, reconnect_every)
        self.conns: dict[str, smtplib.SMTP] = {}
        self.counts: dict[str, int] = {a: 0 for a in aliases}
        self.exhausted: set[str] = set()
        self.creds = {a: get_smtp_credentials(a) for a in aliases}
        self._cursor = 0

    def next_available_alias(self) -> str | None:
        active = [a for a in self.aliases if a not in self.exhausted]
        if not active:
            return None
        alias = active[self._cursor % len(active)]
        self._cursor += 1
        return alias

    def get_conn(self, alias: str) -> smtplib.SMTP:
        if alias in self.conns and self.counts[alias] >= self.reconnect_every:
            self.close_alias(alias)
        if alias not in self.conns:
            host, port, secure, user, password, _ = self.creds[alias]
            self.conns[alias] = open_smtp_connection(host, port, secure, user, password)
            self.counts[alias] = 0
        return self.conns[alias]

    def close_alias(self, alias: str) -> None:
        conn = self.conns.pop(alias, None)
        if conn is not None:
            try:
                conn.quit()
            except Exception:  # noqa: BLE001
                pass

    def close_all(self) -> None:
        for alias in list(self.conns.keys()):
            self.close_alias(alias)

    def send_with_failover(
        self,
        recipient: dict[str, str],
        *,
        audience: str = "creator",
        variant_index: int = 0,
    ) -> tuple[str, str]:
        tried: set[str] = set()
        last_exc: Exception | None = None
        while True:
            alias = self.next_available_alias()
            if alias is None or alias in tried:
                break
            tried.add(alias)
            _, _, _, sender_email, _, sender_name = self.creds[alias]
            msg = build_invitation_email(
                recipient_email=recipient["email"],
                name=recipient["name"],
                platform=recipient["platform"],
                category=recipient["category"],
                handle=recipient["handle"],
                sender_email=sender_email,
                sender_name=sender_name,
                audience=audience,
                website=recipient.get("website", ""),
                variant_index=variant_index,
            )
            for attempt in range(2):
                try:
                    conn = self.get_conn(alias)
                    conn.send_message(msg)
                    self.counts[alias] += 1
                    return sender_email, str(msg["Message-ID"])
                except (smtplib.SMTPServerDisconnected, ConnectionResetError, TimeoutError) as exc:
                    last_exc = exc
                    self.close_alias(alias)
                    if attempt == 0:
                        time.sleep(2.0)
                        continue
                except Exception as exc:  # noqa: BLE001
                    last_exc = exc
                    self.close_alias(alias)
                    if is_quota_error(exc):
                        self.exhausted.add(alias)
                        print(f"[KOTA UYARISI] {sender_email} geçici limite ulaştı: {exc}", file=sys.stderr, flush=True)
                    break
        if last_exc is not None:
            raise last_exc
        raise RuntimeError("Aktif SMTP gönderici kalmadı (tüm hesaplar geçici kota sınırında).")


def main() -> int:
    parser = argparse.ArgumentParser(description="InfluNex Kurucu Influencer Davet E-Posta Aracı")
    parser.add_argument("--env", default=str(DEFAULT_ENV_FILE), help="Ortam dosyası yolu (.env.local)")
    parser.add_argument(
        "--sender",
        choices=["info", "admin", "rotate"],
        default="info",
        help="Gönderici hesap (info, admin veya rotate=info+admin dengeli)",
    )
    parser.add_argument("--to", help="Tekil alıcı e-posta adresi")
    parser.add_argument("--name", default="", help="Tekil alıcı adı")
    parser.add_argument("--platform", default="", help="Tekil alıcı platformu")
    parser.add_argument("--category", default="", help="Tekil alıcı kategorisi")
    parser.add_argument("--handle", default="", help="Tekil alıcı kullanıcı adı (@...)")
    parser.add_argument("--csv", help="Toplu gönderim CSV yolu (email,name,platform,category,handle)")
    parser.add_argument("--log", help="Gönderim günlüğü JSONL dosya yolu (mükerrer gönderimi engeller)")
    parser.add_argument("--delay", type=float, default=6.0, help="Toplu gönderimde iki e-posta arası bekleme (sn)")
    parser.add_argument("--limit", type=int, default=100, help="Tek seferde gönderilecek maksimum e-posta sayısı")
    parser.add_argument("--reconnect-every", type=int, default=20, help="Kaç e-postada bir SMTP oturumu yenilensin")
    parser.add_argument(
        "--audience",
        choices=["creator", "brand"],
        default="creator",
        help="Hedef kitle şablonu (creator veya brand)",
    )
    parser.add_argument(
        "--exclude",
        nargs="*",
        default=[],
        help="Ek hariç tutma dosyaları (outreach/unsubscribed.txt ve hard-bounces.txt otomatik yüklenir)",
    )
    parser.add_argument(
        "--ignore-sent-log",
        action="store_true",
        help="Daha önce --log dosyasında SENT görünüp CUB-01 ile dönen listeyi yeniden dener",
    )
    parser.add_argument("--send", action="store_true", help="Gerçek SMTP gönderimini başlatır (yoksa dry-run)")
    args = parser.parse_args()

    load_env_file(Path(args.env))

    recipients: list[dict[str, str]] = []
    if args.to:
        recipients.append(
            {
                "email": args.to.strip(),
                "name": args.name,
                "platform": args.platform,
                "category": args.category,
                "handle": args.handle,
            }
        )
    elif args.csv:
        csv_path = Path(args.csv)
        if not csv_path.exists():
            print(f"HATA: CSV bulunamadı: {csv_path}", file=sys.stderr)
            return 1
        with csv_path.open("r", encoding="utf-8-sig", newline="") as fh:
            for row in csv.DictReader(fh):
                email = (row.get("email") or "").strip()
                if not email:
                    continue
                recipients.append(
                    {
                        "email": email,
                        "name": (row.get("name") or row.get("brand_name") or "").strip(),
                        "platform": (row.get("platform") or "").strip(),
                        "category": (row.get("category") or row.get("sector") or "").strip(),
                        "handle": (row.get("handle") or "").strip(),
                        "website": (row.get("website") or "").strip(),
                    }
                )
    else:
        parser.print_help()
        return 1

    log_path = Path(args.log) if args.log else None
    already_sent = set() if args.ignore_sent_log else load_sent_emails(log_path)
    suppression_paths = [
        ROOT_DIR / "outreach" / "unsubscribed.txt",
        ROOT_DIR / "outreach" / "hard-bounces.txt",
        *(Path(p) for p in args.exclude),
    ]
    suppressed = load_suppressed_emails(suppression_paths)

    deduped: list[dict[str, str]] = []
    seen_now: set[str] = set()
    for r in recipients:
        norm = r["email"].lower()
        if not is_valid_email(norm):
            print(f"[ATLANDI - GEÇERSİZ E-POSTA] {r['email']}")
            continue
        if norm in suppressed:
            print(f"[ATLANDI - ABONELİKTEN ÇIKMIŞ/BOUNCE] {r['email']}")
            continue
        if norm in already_sent or norm in seen_now:
            continue
        seen_now.add(norm)
        deduped.append(r)

    target_batch = deduped[: max(1, args.limit)]
    remaining_after = max(0, len(deduped) - len(target_batch))
    if not target_batch:
        print("Gönderilecek geçerli yeni alıcı bulunamadı (tümü daha önce gönderilmiş).")
        return 0

    aliases = ["info", "admin"] if args.sender == "rotate" else [args.sender]

    if not args.send:
        first_email = get_smtp_credentials(aliases[0])[3]
        print(
            f"DRY-RUN MODU ({len(target_batch)} alıcı, kalan={remaining_after}, mod={args.sender}, kitle={args.audience}, ilk gönderici={first_email}):"
        )
        for idx, r in enumerate(target_batch[:10], start=1):
            msg = build_invitation_email(
                recipient_email=r["email"],
                name=r["name"],
                platform=r["platform"],
                category=r["category"],
                handle=r["handle"],
                sender_email=first_email,
                audience=args.audience,
                website=r.get("website", ""),
                variant_index=idx - 1,
            )
            print(f"  {idx}. TO={r['email']} | SUBJECT={msg['Subject']}")
        if len(target_batch) > 10:
            print(f"  ... (+{len(target_batch) - 10} alıcı daha)")
        print("Gerçek gönderim için --send bayrağını ekleyin.")
        return 0

    pool = SmtpPool(aliases=aliases, reconnect_every=args.reconnect_every)
    sent_count = 0
    failed_count = 0
    consecutive_errors = 0
    stopped_by_quota = False

    try:
        for idx, r in enumerate(target_batch, start=1):
            try:
                sender_email, msg_id = pool.send_with_failover(
                    r,
                    audience=args.audience,
                    variant_index=idx - 1,
                )
                sent_count += 1
                consecutive_errors = 0
                print(
                    f"[GÖNDERİLDİ {idx}/{len(target_batch)}] ({sender_email}) -> {r['email']} ({msg_id})",
                    flush=True,
                )
                append_log(
                    log_path,
                    {
                        "timestamp": datetime.now(timezone.utc).isoformat(),
                        "status": "SENT",
                        "sender": sender_email,
                        "email": r["email"],
                        "name": r["name"],
                        "messageId": msg_id,
                    },
                )
            except Exception as exc:  # noqa: BLE001
                failed_count += 1
                consecutive_errors += 1
                print(
                    f"[HATA {idx}/{len(target_batch)}] {r['email']}: {exc}",
                    file=sys.stderr,
                    flush=True,
                )
                append_log(
                    log_path,
                    {
                        "timestamp": datetime.now(timezone.utc).isoformat(),
                        "status": "FAILED",
                        "email": r["email"],
                        "error": str(exc),
                    },
                )
                if pool.next_available_alias() is None or consecutive_errors >= 5:
                    stopped_by_quota = True
                    print(
                        "[DURAKLATILDI] SMTP kota sınırına veya ardışık hata eşiğine ulaşıldı. Kalan alıcılar sent-log.jsonl sayesinde kaldığı yerden güvenle devam ettirilebilir.",
                        file=sys.stderr,
                        flush=True,
                    )
                    break

            if idx < len(target_batch) and args.delay > 0:
                time.sleep(args.delay)
    finally:
        pool.close_all()

    not_attempted = len(target_batch) - sent_count - failed_count + remaining_after
    print(
        f"ÖZET: Gönderilen={sent_count}, Hatalı={failed_count}, Kalan={not_attempted}, KotaDurdurdu={stopped_by_quota}",
        flush=True,
    )
    return 0 if failed_count == 0 and not stopped_by_quota else 2


if __name__ == "__main__":
    raise SystemExit(main())
