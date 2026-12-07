#!/usr/bin/env python3
"""
InfluNex Kurucu Influencer Davet E-Posta Aracı
- Kimlik bilgilerini yalnızca .env.local veya ortam değişkenlerinden okur (kodda şifre tutulmaz).
- Varsayılan olarak --dry-run (gönderimsiz önizleme) çalışır; gerçek gönderim için --send gerekir.
- JSONL gönderim günlüğü ile aynı adrese mükerrer gönderimi engeller.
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


def build_invitation_email(
    *,
    recipient_email: str,
    name: str,
    platform: str,
    category: str,
    handle: str = "",
    sender_email: str = "info@influnex.com.tr",
    sender_name: str = "InfluNex",
) -> EmailMessage:
    clean_name = name.strip() or "İçerik Üreticisi"
    clean_platform = platform.strip() or "sosyal medya"
    clean_category = category.strip() or "dijital içerik"
    clean_handle = handle.strip()
    handle_suffix = f" ({clean_handle})" if clean_handle else ""

    subject = (
        f"{clean_name}, markalardan doğrudan iş birliği teklifi almak ister misin? — InfluNex"
    )

    plain_text = (
        f"Merhaba {clean_name},\n\n"
        f"{clean_platform}{handle_suffix} üzerindeki {clean_category} içeriklerini inceledik ve yeni yayına aldığımız "
        f"InfluNex (https://www.influnex.com.tr) platformuna kurucu içerik üreticilerinden biri olarak davet etmek istedik.\n\n"
        f"InfluNex yayıncılar için neden farklı?\n"
        f"- Üyelik ve listeleme tamamen ücretsiz (aylık aidat veya abonelik yok)\n"
        f"- %85 net üretici kazancı (yalnızca tamamlanan işlerde %15 platform hizmet bedeli)\n"
        f"- Güvenli ödeme akışı: Marka ödemesi iş başlamadan kayıt altına alınır\n"
        f"- Tam kontrol sende: Reels, Story, TikTok, YouTube veya UGC paket fiyatını, teslim süreni ve revizyon hakkını kendin belirlersin\n\n"
        f"Kurucu dönemde profilini oluşturan üreticiler kategori ve şehir vitrinlerinde öncelikli olarak öne çıkıyor.\n"
        f"Ücretsiz profilini 2 dakikada inceleyip açabilirsin:\n"
        f"https://www.influnex.com.tr/tr/kayit?role=CREATOR\n\n"
        f"Soruların veya iş birliği taleplerin için bu e-postayı doğrudan yanıtlayabilir ya da aşağıdaki adreslerden bize ulaşabilirsin:\n"
        f"- Genel & İş Birliği: info@influnex.com.tr\n"
        f"- Yönetim & Doğrulama: admin@influnex.com.tr\n\n"
        f"Bu tür iş birliği davetlerini almak istemiyorsan kısaca yanıt vererek belirtmen yeterli, listemizden hemen çıkarırız.\n\n"
        f"Sevgiler,\n"
        f"InfluNex Ekibi\n"
        f"https://www.influnex.com.tr\n"
        f"info@influnex.com.tr | admin@influnex.com.tr\n"
    )

    esc_name = html.escape(clean_name)
    esc_platform = html.escape(clean_platform)
    esc_category = html.escape(clean_category)
    esc_handle_suffix = html.escape(handle_suffix)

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
                <p style="margin:0 0 14px;">Merhaba <strong>{esc_name}</strong>,</p>
                <p style="margin:0 0 16px;">
                  <strong>{esc_platform}{esc_handle_suffix}</strong> üzerindeki <strong>{esc_category}</strong> içeriklerini inceledik ve yeni yayına aldığımız
                  <a href="https://www.influnex.com.tr" style="color:#4338ca;font-weight:600;text-decoration:none;">InfluNex</a>
                  platformuna kurucu içerik üreticilerinden biri olarak davet etmek istedik.
                </p>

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
                        <li><strong>Tam kontrol sende:</strong> Reels, Story, TikTok, YouTube veya UGC paket fiyatını, teslim süreni ve revizyon hakkını kendin belirlersin.</li>
                      </ul>
                    </td>
                  </tr>
                </table>

                <p style="margin:0 0 22px;">
                  Kurucu dönemde profilini oluşturan üreticiler kategori ve şehir vitrinlerinde öncelikli olarak öne çıkıyor.
                  Ücretsiz profilini 2 dakikada inceleyip oluşturabilirsin:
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
                        Soruların veya iş birliği taleplerin için bu e-postayı doğrudan yanıtlayabilir ya da bize ulaşabilirsin:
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
                        Bu tür iş birliği davetlerini almak istemiyorsan kısaca yanıt vererek belirtmen yeterli; listemizden hemen çıkarırız.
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


def get_smtp_credentials(sender_alias: str) -> tuple[str, int, bool, str, str]:
    host = os.environ.get("INFLUNEX_SMTP_HOST", "mail.kurumsaleposta.com").strip()
    port = int(os.environ.get("INFLUNEX_SMTP_PORT", "465").strip())
    secure = os.environ.get("INFLUNEX_SMTP_SECURE", "true").strip().lower() != "false"

    if sender_alias == "admin":
        user = os.environ.get("INFLUNEX_SMTP_ADMIN_USER", "admin@influnex.com.tr").strip()
        password = os.environ.get("INFLUNEX_SMTP_ADMIN_PASS", "").strip()
    else:
        user = os.environ.get("INFLUNEX_SMTP_USER", "info@influnex.com.tr").strip()
        password = os.environ.get("INFLUNEX_SMTP_PASS", "").strip()

    if not user or not password:
        raise RuntimeError(
            "SMTP kimlik bilgileri eksik. .env.local içinde INFLUNEX_SMTP_USER / INFLUNEX_SMTP_PASS tanımlayın."
        )
    return host, port, secure, user, password


def open_smtp_connection(host: str, port: int, secure: bool, user: str, password: str) -> smtplib.SMTP:
    ctx = ssl.create_default_context()
    if secure and port == 465:
        conn: smtplib.SMTP = smtplib.SMTP_SSL(host, port, timeout=20, context=ctx)
    else:
        conn = smtplib.SMTP(host, port, timeout=20)
        conn.ehlo()
        conn.starttls(context=ctx)
        conn.ehlo()
    conn.login(user, password)
    return conn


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


def main() -> int:
    parser = argparse.ArgumentParser(description="InfluNex Kurucu Influencer Davet E-Posta Aracı")
    parser.add_argument("--env", default=str(DEFAULT_ENV_FILE), help="Ortam dosyası yolu (.env.local)")
    parser.add_argument("--sender", choices=["info", "admin"], default="info", help="Gönderici hesap (info veya admin)")
    parser.add_argument("--to", help="Tekil alıcı e-posta adresi")
    parser.add_argument("--name", default="İçerik Üreticisi", help="Tekil alıcı adı")
    parser.add_argument("--platform", default="Instagram", help="Tekil alıcı platformu")
    parser.add_argument("--category", default="Dijital İçerik", help="Tekil alıcı kategorisi")
    parser.add_argument("--handle", default="", help="Tekil alıcı kullanıcı adı (@...)")
    parser.add_argument("--csv", help="Toplu gönderim CSV yolu (email,name,platform,category,handle)")
    parser.add_argument("--log", help="Gönderim günlüğü JSONL dosya yolu (mükerrer gönderimi engeller)")
    parser.add_argument("--delay", type=float, default=8.0, help="Toplu gönderimde iki e-posta arası bekleme (sn)")
    parser.add_argument("--limit", type=int, default=30, help="Tek seferde gönderilecek maksimum e-posta sayısı")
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
                        "name": (row.get("name") or "").strip(),
                        "platform": (row.get("platform") or "Instagram").strip(),
                        "category": (row.get("category") or "Dijital İçerik").strip(),
                        "handle": (row.get("handle") or "").strip(),
                    }
                )
    else:
        parser.print_help()
        return 1

    log_path = Path(args.log) if args.log else None
    already_sent = load_sent_emails(log_path)

    deduped: list[dict[str, str]] = []
    seen_now: set[str] = set()
    for r in recipients:
        norm = r["email"].lower()
        if not is_valid_email(norm):
            print(f"[ATLANDI - GEÇERSİZ E-POSTA] {r['email']}")
            continue
        if norm in already_sent or norm in seen_now:
            print(f"[ATLANDI - DAHA ÖNCE GÖNDERİLDİ/MÜKERRER] {r['email']}")
            continue
        seen_now.add(norm)
        deduped.append(r)

    target_batch = deduped[: max(1, args.limit)]
    if not target_batch:
        print("Gönderilecek geçerli yeni alıcı bulunamadı.")
        return 0

    host, port, secure, sender_email, password = get_smtp_credentials(args.sender)
    sender_name = "InfluNex Yönetim" if args.sender == "admin" else "InfluNex"

    if not args.send:
        print(f"DRY-RUN MODU ({len(target_batch)} alıcı, gönderici: {sender_email}):")
        for idx, r in enumerate(target_batch, start=1):
            msg = build_invitation_email(
                recipient_email=r["email"],
                name=r["name"],
                platform=r["platform"],
                category=r["category"],
                handle=r["handle"],
                sender_email=sender_email,
                sender_name=sender_name,
            )
            print(f"  {idx}. TO={r['email']} | SUBJECT={msg['Subject']}")
        print("Gerçek gönderim için --send bayrağını ekleyin.")
        return 0

    sent_count = 0
    failed_count = 0
    with open_smtp_connection(host, port, secure, sender_email, password) as conn:
        for idx, r in enumerate(target_batch, start=1):
            msg = build_invitation_email(
                recipient_email=r["email"],
                name=r["name"],
                platform=r["platform"],
                category=r["category"],
                handle=r["handle"],
                sender_email=sender_email,
                sender_name=sender_name,
            )
            try:
                conn.send_message(msg)
                sent_count += 1
                print(f"[GÖNDERİLDİ {idx}/{len(target_batch)}] {r['email']} (Message-ID: {msg['Message-ID']})")
                append_log(
                    log_path,
                    {
                        "timestamp": datetime.now(timezone.utc).isoformat(),
                        "status": "SENT",
                        "sender": sender_email,
                        "email": r["email"],
                        "name": r["name"],
                        "messageId": msg["Message-ID"],
                    },
                )
            except Exception as exc:  # noqa: BLE001
                failed_count += 1
                print(f"[HATA {idx}/{len(target_batch)}] {r['email']}: {exc}", file=sys.stderr)
                append_log(
                    log_path,
                    {
                        "timestamp": datetime.now(timezone.utc).isoformat(),
                        "status": "FAILED",
                        "sender": sender_email,
                        "email": r["email"],
                        "error": str(exc),
                    },
                )

            if idx < len(target_batch) and args.delay > 0:
                time.sleep(args.delay)

    print(f"ÖZET: Gönderilen={sent_count}, Hatalı={failed_count}")
    return 0 if failed_count == 0 else 2


if __name__ == "__main__":
    raise SystemExit(main())
