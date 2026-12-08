#!/usr/bin/env python3
"""
InfluNex Kamuya Açık Influencer & İçerik Üreticisi Keşif Aracı
- Yalnızca kamuya açık YouTube video/kanal açıklamalarında üreticinin kendisi tarafından
  paylaşılan iş birliği / PR / iletişim e-posta adreslerini (ve varsa Instagram kullanıcı adını) derler.
- Hiçbir giriş duvarı, CAPTCHA veya korumalı alan aşılmaz.
- Daha önce gönderilmiş veya eldeki listelerde bulunan adresleri hariç tutar (--exclude-*),
  özel alan adlarının MX kayıtlarını doğrular ve temiz UTF-8 CSV çıktısı üretir.
"""

from __future__ import annotations

import argparse
import concurrent.futures
import csv
import json
import re
import subprocess
import sys
from pathlib import Path

EMAIL_RE = re.compile(r"\b[A-Za-z0-9._%+\-]+@[A-Za-z0-9.\-]+\.[A-Za-z]{2,}\b")
IG_URL_RE = re.compile(
    r"https?://(?:www\.)?instagram\.com/([A-Za-z0-9._]{3,30})",
    re.IGNORECASE,
)
IG_TEXT_RE = re.compile(
    r"instagram\s*[:\-]\s*@([A-Za-z0-9._]{3,30})",
    re.IGNORECASE,
)

COMMON_VALID_DOMAINS = {
    "gmail.com",
    "hotmail.com",
    "outlook.com",
    "icloud.com",
    "me.com",
    "yahoo.com",
    "yandex.com",
    "live.com",
    "windowslive.com",
}

EXCLUDED_DOMAINS = {
    "youtube.com",
    "google.com",
    "example.com",
    "test.com",
    "sentry.io",
    "instagram.com",
    "tiktok.com",
    "facebook.com",
    "twitter.com",
    "x.com",
    "influnex.com.tr",
    "wixpress.com",
    "shopify.com",
    "amazon.com",
    "trendyol.com",
    "hepsiburada.com",
    "n11.com",
    "sahibinden.com",
    "spotify.com",
    "apple.com",
    "microsoft.com",
}

EXCLUDED_LOCAL_PREFIXES = (
    "noreply",
    "no-reply",
    "donotreply",
    "support",
    "destek",
    "abuse",
    "privacy",
    "legal",
    "kvkk",
    "copyright",
    "security",
    "postmaster",
    "mailer-daemon",
)

DEFAULT_QUERIES: list[tuple[str, str]] = [
    ("Güzellik & Makyaj", "günlük makyaj rutini vlog işbirliği"),
    ("Güzellik & Makyaj", "cilt bakımı ürünlerim favorilerim vlog"),
    ("Moda & Stil", "benimle hazırlan kombin önerileri vlog"),
    ("Moda & Stil", "zara mango pull bear alışveriş haul"),
    ("Teknoloji", "telefon bilgisayar inceleme kutu açılımı"),
    ("Teknoloji", "yazılım yapay zeka teknoloji kanalı türkiye"),
    ("Yemek & Gastronomi", "kolay akşam yemeği tarifi mutfak vlog"),
    ("Yemek & Gastronomi", "sokak lezzetleri mekan inceleme istanbul izmir"),
    ("Anne & Bebek", "bebek alışverişi hastane çantası anne vlog"),
    ("Anne & Bebek", "ek gıda tarifleri anne bebek günlük rutin"),
    ("Spor & Fitness", "evde antrenman pilates fitness vlog türkiye"),
    ("Spor & Fitness", "vücut geliştirme beslenme programı vlog"),
    ("Sağlık & Beslenme", "diyetisyen sağlıklı beslenme tarifleri vlog"),
    ("Seyahat & Yaşam", "kamp karavan doğa gezi vlog türkiye"),
    ("Seyahat & Yaşam", "avrupa yurt dışı gezi rehberi vlog"),
    ("UGC & İçerik Üretimi", "ugc içerik üreticisi türkiye portfolyo"),
    ("UGC & İçerik Üretimi", "içerik üreticisi olmak youtube ekipmanlarım"),
    ("Ev & Dekorasyon", "ev turu oda yenileme ikea alışverişi"),
    ("Ev & Dekorasyon", "temizlik düzen motivasyon günlük vlog"),
    ("Otomobil & Motor", "araba inceleme test sürüşü otomobil vlog"),
    ("Otomobil & Motor", "motovlog motosiklet gezi inceleme türkiye"),
    ("Oyun & Espor", "valorant cs2 oyun inceleme türkiye"),
    ("Eğitim & Kitap", "kitap önerileri okuma vlog ders çalışma"),
    ("Eğitim & Kitap", "ingilizce öğrenme yurt dışı eğitim vlog"),
    ("Finans & Girişim", "borsa yatırım finansal özgürlük türkiye"),
    ("Evcil Hayvan", "kedi köpek bakımı pet vlog türkiye"),
    ("Kahve & Lifestyle", "benimle bir gün üniversite hayatı vlog"),
    ("Fotoğraf & Video", "video kurgu kamera lens inceleme türkiye"),
]


def is_business_contact_email(email: str) -> bool:
    clean = email.strip().lower().rstrip(".")
    if "@" not in clean or ".." in clean or any(ch.isspace() for ch in clean):
        return False
    local, domain = clean.split("@", 1)
    if not local or not domain:
        return False
    parts = domain.split(".")
    if len(parts) < 2 or len(parts[-1]) < 2 or any(not part for part in parts):
        return False
    # Reject common doubled-TLD typos in YouTube bios (e.g. ".com.com").
    if (
        len(parts) >= 3
        and parts[-1] == parts[-2]
        and parts[-1] in {"com", "net", "org", "edu", "gov", "info", "biz", "tr", "io", "co"}
    ):
        return False
    if domain in EXCLUDED_DOMAINS:
        return False
    if any(local.startswith(prefix) for prefix in EXCLUDED_LOCAL_PREFIXES):
        return False
    if domain.endswith((".png", ".jpg", ".jpeg", ".webp", ".gif", ".svg", ".mp4")):
        return False
    return True


def pick_best_contact_email(description: str) -> str | None:
    if not description:
        return None

    priority_keywords = (
        "iş birliği",
        "işbirliği",
        "isbirligi",
        "is birligi",
        "reklam",
        "pr",
        "iletişim",
        "iletisim",
        "contact",
        "business",
        "sponsor",
        "booking",
        "mail",
        "e-posta",
        "eposta",
        "menajer",
        "ajans",
        "collab",
    )

    for line in description.splitlines():
        lower = line.lower()
        if any(k in lower for k in priority_keywords):
            for match in EMAIL_RE.findall(line):
                if is_business_contact_email(match):
                    return match.strip().lower()

    for match in EMAIL_RE.findall(description):
        if is_business_contact_email(match):
            return match.strip().lower()
    return None


def extract_instagram_handle(description: str) -> str:
    if not description:
        return ""
    reserved = {"p", "reel", "reels", "stories", "explore", "tv", "http", "https", "www"}
    for pattern in (IG_URL_RE, IG_TEXT_RE):
        for match in pattern.findall(description):
            handle = match.strip().strip("./").lower()
            if handle and len(handle) >= 3 and handle not in reserved:
                return f"@{handle}"
    return ""


def check_domain_mx(domain: str) -> tuple[str, bool]:
    if domain in COMMON_VALID_DOMAINS:
        return domain, True
    try:
        proc = subprocess.run(
            ["nslookup", "-type=MX", domain],
            capture_output=True,
            text=True,
            encoding="utf-8",
            errors="ignore",
            timeout=10,
        )
        out = proc.stdout.lower()
        for line in out.splitlines():
            match = re.search(r"mail exchanger\s*=\s*(?:\d+\s+)?(\S+)", line)
            if not match:
                continue
            host = match.group(1).strip().rstrip(".")
            # Reject RFC 7505 null-MX targets ("(root)" on Windows nslookup or "." on POSIX).
            if re.fullmatch(r"[a-z0-9-]+(?:\.[a-z0-9-]+)*\.[a-z]{2,}", host):
                return domain, True
        return domain, False
    except Exception:  # noqa: BLE001
        return domain, False


def load_excluded_emails(paths: list[str]) -> set[str]:
    excluded: set[str] = set()
    for raw_path in paths:
        p = Path(raw_path)
        if not p.exists():
            continue
        text = p.read_text(encoding="utf-8-sig", errors="ignore")
        if p.suffix.lower() == ".jsonl":
            for line in text.splitlines():
                if not line.strip():
                    continue
                try:
                    item = json.loads(line)
                    if item.get("email"):
                        excluded.add(str(item["email"]).strip().lower())
                except json.JSONDecodeError:
                    continue
        elif p.suffix.lower() == ".csv":
            with p.open("r", encoding="utf-8-sig", newline="") as fh:
                for row in csv.DictReader(fh):
                    em = (row.get("email") or "").strip().lower()
                    if em:
                        excluded.add(em)
        else:
            for match in EMAIL_RE.findall(text):
                excluded.add(match.strip().lower())
    return excluded


def search_category(
    category: str,
    query: str,
    per_query: int,
    min_followers: int,
    max_followers: int,
) -> list[dict[str, object]]:
    cmd = [
        "yt-dlp",
        "--skip-download",
        "--no-warnings",
        "--ignore-errors",
        "--dump-json",
        f"ytsearch{per_query}:{query}",
    ]
    proc = subprocess.run(
        cmd,
        capture_output=True,
        text=True,
        encoding="utf-8",
        errors="ignore",
        timeout=120,
    )
    results: list[dict[str, object]] = []
    for raw_line in proc.stdout.splitlines():
        raw_line = raw_line.strip()
        if not raw_line.startswith("{"):
            continue
        try:
            data = json.loads(raw_line)
        except json.JSONDecodeError:
            continue

        desc = str(data.get("description") or "")
        email = pick_best_contact_email(desc)
        if not email:
            continue

        followers = int(data.get("channel_follower_count") or 0)
        if min_followers > 0 and followers and followers < min_followers:
            continue
        if max_followers > 0 and followers and followers > max_followers:
            continue

        channel = str(data.get("channel") or data.get("uploader") or "").strip()
        uploader_id = str(data.get("uploader_id") or "").strip()
        channel_url = str(data.get("channel_url") or data.get("uploader_url") or "").strip()
        ig_handle = extract_instagram_handle(desc)

        platform = "YouTube & Instagram" if ig_handle else "YouTube"
        handle = ig_handle or uploader_id

        results.append(
            {
                "name": channel or uploader_id or "İçerik Üreticisi",
                "handle": handle,
                "youtube_handle": uploader_id,
                "instagram_handle": ig_handle,
                "platform": platform,
                "category": category,
                "followers": followers,
                "email": email,
                "source_url": channel_url or str(data.get("webpage_url") or ""),
            }
        )
    return results


def main() -> int:
    parser = argparse.ArgumentParser(
        description="InfluNex Kamuya Açık Influencer Keşif Aracı (YouTube/Instagram)"
    )
    parser.add_argument(
        "--out",
        default="outreach/discovered-influencers.csv",
        help="Çıktı CSV dosya yolu (varsayılan: outreach/discovered-influencers.csv)",
    )
    parser.add_argument(
        "--per-query",
        type=int,
        default=15,
        help="Sorgu başına incelenecek maksimum video sayısı",
    )
    parser.add_argument(
        "--min-followers",
        type=int,
        default=2000,
        help="Minimum takipçi/abone filtresi",
    )
    parser.add_argument(
        "--max-followers",
        type=int,
        default=2000000,
        help="Maksimum takipçi/abone filtresi (0 = sınırsız)",
    )
    parser.add_argument(
        "--workers",
        type=int,
        default=6,
        help="Paralel arama iş parçacığı sayısı",
    )
    parser.add_argument(
        "--exclude",
        nargs="*",
        default=[],
        help="Hariç tutulacak mevcut CSV/JSONL/TXT dosyaları",
    )
    parser.add_argument(
        "--skip-mx",
        action="store_true",
        help="DNS MX doğrulamasını atla",
    )
    parser.add_argument(
        "--queries-file",
        default="",
        help="Ek/özel arama sorguları dosyası ('Kategori|sorgu' satırları veya JSON listesi)",
    )
    parser.add_argument(
        "--append-default-queries",
        action="store_true",
        help="--queries-file verildiğinde varsayılan sorguları da dahil et",
    )
    args = parser.parse_args()

    queries: list[tuple[str, str]] = []
    if args.queries_file:
        qf_path = Path(args.queries_file)
        if not qf_path.exists():
            print(f"HATA: Sorgu dosyası bulunamadı: {qf_path}", file=sys.stderr)
            return 1
        raw_qf = qf_path.read_text(encoding="utf-8-sig").strip()
        if raw_qf.startswith("["):
            for item in json.loads(raw_qf):
                if isinstance(item, (list, tuple)) and len(item) >= 2:
                    queries.append((str(item[0]).strip(), str(item[1]).strip()))
        else:
            for line in raw_qf.splitlines():
                s = line.strip()
                if not s or s.startswith("#") or "|" not in s:
                    continue
                cat_part, q_part = s.split("|", 1)
                if cat_part.strip() and q_part.strip():
                    queries.append((cat_part.strip(), q_part.strip()))
    if not args.queries_file or args.append_default_queries:
        queries.extend(DEFAULT_QUERIES)

    excluded_emails = load_excluded_emails(args.exclude)
    if excluded_emails:
        print(f"Hariç tutulan mevcut adres sayısı: {len(excluded_emails)}", flush=True)

    all_rows: list[dict[str, object]] = []
    with concurrent.futures.ThreadPoolExecutor(max_workers=max(1, args.workers)) as pool:
        futures = {
            pool.submit(
                search_category,
                cat,
                q,
                args.per_query,
                args.min_followers,
                args.max_followers,
            ): (cat, q)
            for cat, q in queries
        }
        for fut in concurrent.futures.as_completed(futures):
            cat, q = futures[fut]
            try:
                rows = fut.result()
                print(f"[{cat}] ({q[:28]}...) -> {len(rows)} aday", flush=True)
                all_rows.extend(rows)
            except Exception as exc:  # noqa: BLE001
                print(f"[{cat}] uyarı: {exc}", file=sys.stderr, flush=True)

    # Deduplicate by normalized email AND channel source_url, skipping excluded addresses
    by_email: dict[str, dict[str, object]] = {}
    seen_channels: set[str] = set()
    for row in sorted(all_rows, key=lambda r: int(r["followers"]), reverse=True):
        email = str(row["email"]).lower()
        channel_key = str(row.get("source_url") or row.get("youtube_handle") or "").lower()
        if email in excluded_emails or email in by_email:
            continue
        if channel_key and channel_key in seen_channels:
            continue
        by_email[email] = row
        if channel_key:
            seen_channels.add(channel_key)

    deduped = sorted(
        by_email.values(),
        key=lambda r: int(r["followers"]),
        reverse=True,
    )

    if not args.skip_mx and deduped:
        domains = sorted({str(r["email"]).split("@")[1].lower() for r in deduped})
        valid_domains: set[str] = set()
        dead_domains: list[str] = []
        with concurrent.futures.ThreadPoolExecutor(max_workers=16) as pool:
            for dom, ok in pool.map(check_domain_mx, domains):
                if ok:
                    valid_domains.add(dom)
                else:
                    dead_domains.append(dom)
        if dead_domains:
            print(f"MX kaydı olmayan elenen alan adları ({len(dead_domains)}): {dead_domains}", flush=True)
        deduped = [r for r in deduped if str(r["email"]).split("@")[1].lower() in valid_domains]

    out_path = Path(args.out)
    out_path.parent.mkdir(parents=True, exist_ok=True)
    fieldnames = [
        "name",
        "handle",
        "youtube_handle",
        "instagram_handle",
        "platform",
        "category",
        "followers",
        "email",
        "source_url",
    ]
    with out_path.open("w", encoding="utf-8-sig", newline="") as fh:
        writer = csv.DictWriter(fh, fieldnames=fieldnames)
        writer.writeheader()
        writer.writerows(deduped)

    print(f"TOPLAM YENİ & DOĞRULANMIŞ INFLUENCER: {len(deduped)} -> {out_path}", flush=True)
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
