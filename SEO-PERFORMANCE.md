# InfluNex — Performans ve Core Web Vitals Raporu (`SEO-PERFORMANCE.md`)

> Not: Aşağıdaki süreler bu oturumda **doğrudan ölçülen** TTFB (Node `fetch`), Playwright yükleme süreleri ve `next build` paket boyutlarıdır. Saha verisi (CrUX p75) yeterli gerçek kullanıcı trafiği oluştuğunda Google Search Console / PageSpeed Insights üzerinden ölçülmelidir.

## Canlı TTFB Ölçümleri (2026-12-27, Tek İstek Örneklemi)
| Rota | HTTP | TTFB (ms) | Hedef (`≤ 800 ms`) |
| --- | --- | --- | --- |
| `/tr` | `200` | `706 ms` | Uygun |
| `/en` | `200` | `803 ms` | Sınırda (soğuk önbellek) |
| `/tr/influencer` | `200` | `589 ms` | Uygun |
| `/en/creators` | `200` | `443 ms` | Uygun |
| `/tr/ugc` | `200` | `456 ms` | Uygun |
| `/tr/model-cast` | `200` | `301 ms` | Uygun |
| `/tr/reklam-yuzu` | `200` | `351 ms` | Uygun |
| `/tr/hakkimizda` | `200` | `254 ms` | Uygun |
| `/tr/marka-tarama` | `200` | `311 ms` | Uygun |
| `/tr/influencer-reklam-fiyatlari` | `200` | `311 ms` | Uygun |
| `/tr/karsilastirma` | `200` | `559 ms` | Uygun |
| `/tr/sozluk` | `200` | `364 ms` | Uygun |
| `/tr/blog` | `200` | `292 ms` | Uygun |

## Önceki Turlarda Uygulanan ve Canlıda Olan Performans İyileştirmeleri
- **Tıklanınca yüklenen portfolyo videoları (`PortfolioVideoCard.tsx`):** `/tr/influencer/guldkoc` erken MP4 indirmesi `5` → **`0`**; yükleme süresi `30 sn+` zaman aşımı → **`1,4 sn`**.
- **Auth / Firestore SDK ayrıştırması (`authClient.ts`):** `/[locale]/influencer/[slug]` First Load JS `229 kB` → **`152 kB`** (ardından üst akış `d2e60b1` ile **`115 kB`**).
- **`next/dynamic` panel kod bölme (`RoleDashboard.tsx`):** 11 ağır panel bölümü yalnızca açıldığında indiriliyor (`318 kB` → `304–310 kB`).
- **Görseller:** `CreatorAvatar` varsayılan `loading="lazy"` + `decoding="async"`; profil kahraman görseli/avatarı `priority` (`loading="eager"` + `fetchPriority="high"`).
- **Statik varlık önbelleği:** `/_next/static/:path*` için `public, max-age=31536000, immutable`.
- **Hata kurtarma:** `global-error.tsx`, `[locale]/error.tsx` ve `ChunkErrorRecovery.tsx` ile deploy geçişinde beyaz ekran önleme.

## Bu Turda Eklenen Performans İyileştirmeleri (Deploy Bekliyor)
- `firebase.json`: `/sitemap.xml`, `/sitemaps/**`, `/llms.txt` ve `/llms-full.txt` için `s-maxage=1800, stale-while-revalidate=3600` (bot TTFB düşer).
- `src/app/favicon.ico/route.ts`: `/favicon.ico` → `301` (`immutable` 7 gün).

## Gelecek Performans Fırsatları (P2/P3)
- `public/` içindeki büyük tanıtım videoları (`influnex-tanitim-16x9.mp4` `2,8 MB`, `influnex-tanitim-reels-9x16.mp4` `2,7 MB`) ve büyük sosyal medya PNG'leri (`448 KB`, `308 KB`) sayfalarda otomatik yüklenmiyor; depo/imaj boyutunu küçültmek için istenirse harici depolamaya taşınabilir.
- Gerçek kullanıcı trafiği arttığında CrUX / PageSpeed Insights üzerinden **LCP, INP, CLS (p75)** ölçülmeli.
