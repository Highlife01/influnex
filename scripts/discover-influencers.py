#!/usr/bin/env python3
"""
InfluNex Kamuya Açık Influencer & İçerik Üreticisi Keşif Aracı
- Yalnızca kamuya açık YouTube video/kanal açıklamalarında üreticinin kendisi tarafından
  paylaşılan iş birliği / PR / iletişim e-posta adreslerini (ve varsa Instagram kullanıcı adını) derler.
- Hiçbir giriş duvarı, CAPTCHA veya korumalı alan aşılmaz.
- Çıktıyı temiz, mükerrerlerden arındırılmış UTF-8 CSV olarak yazar.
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
)

DEFAULT_QUERIES: list[tuple[str, str]] = [
    ("Güzellik & Makyaj", "makyaj cilt bakımı rutini vlog işbirliği"),
    ("Moda & Stil", "kombin alışveriş haul vlog iş birliği"),
    ("Teknoloji", "teknoloji inceleme kutu açılımı işbirliği"),
    ("Yemek & Gastronomi", "pratik yemek tarifi mutfak vlog işbirliği"),
    ("Anne & Bebek", "anne bebek rutin alışveriş vlog işbirliği"),
    ("Spor & Fitness", "fitness antrenman beslenme vlog işbirliği"),
    ("Seyahat & Yaşam", "seyahat gezi vlog türkiye işbirliği"),
    ("UGC & İçerik Üretimi", "ugc içerik üreticisi türkiye nasıl olunur"),
    ("Oyun & Espor", "oyun inceleme gameplay türkiye sponsorluk"),
    ("Ev & Dekorasyon", "ev turu dekorasyon düzen vlog işbirliği"),
]


def is_business_contact_email(email: str) -> bool:
    clean = email.strip().lower().rstrip(".")
    if "@" not in clean:
        return False
    local, domain = clean.split("@", 1)
    if domain in EXCLUDED_DOMAINS:
        return False
    if any(local.startswith(prefix) for prefix in EXCLUDED_LOCAL_PREFIXES):
        return False
    if domain.endswith((".png", ".jpg", ".jpeg", ".webp", ".gif", ".svg")):
        return False
    return True


def pick_best_contact_email(description: str) -> str | None:
    if not description:
        return None

    # Prefer lines explicitly mentioning PR / collaboration / contact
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
    )

    lines = description.splitlines()
    for line in lines:
        lower = line.lower()
        if any(k in lower for k in priority_keywords):
            for match in EMAIL_RE.findall(line):
                if is_business_contact_email(match):
                    return match.strip().lower()

    # Fallback: any valid public email in description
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
        timeout=90,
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
        default=12,
        help="Kategori başına incelenecek maksimum video sayısı",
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
        default=1500000,
        help="Maksimum takipçi/abone filtresi (0 = sınırsız)",
    )
    parser.add_argument(
        "--workers",
        type=int,
        default=4,
        help="Paralel arama iş parçacığı sayısı",
    )
    args = parser.parse_args()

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
            ): cat
            for cat, q in DEFAULT_QUERIES
        }
        for fut in concurrent.futures.as_completed(futures):
            cat = futures[fut]
            try:
                rows = fut.result()
                print(f"[{cat}] {len(rows)} kamuya açık iş birliği e-postası bulundu")
                all_rows.extend(rows)
            except Exception as exc:  # noqa: BLE001
                print(f"[{cat}] uyarı: {exc}", file=sys.stderr)

    # Deduplicate by normalized email AND by channel source_url so the same creator is never emailed twice
    by_email: dict[str, dict[str, object]] = {}
    seen_channels: set[str] = set()
    for row in sorted(all_rows, key=lambda r: int(r["followers"]), reverse=True):
        email = str(row["email"]).lower()
        channel_key = str(row.get("source_url") or row.get("youtube_handle") or "").lower()
        if email in by_email:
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

    print(f"TOPLAM BENZERSİZ INFLUENCER: {len(deduped)} -> {out_path}")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
