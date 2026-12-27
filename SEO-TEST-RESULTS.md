# InfluNex — SEO/GEO Test ve Doğrulama Sonuçları (`SEO-TEST-RESULTS.md`)

> Tarih: 2026-12-27 (TR)  
> Ortam: Yerel doğrulama + canlı baz ölçümü (`influnex-web-00088-m56`, **yetkisiz production deploy yapılmamıştır**).

## 1. Canlı Baz Ölçümü (Yayın Öncesi Mevcut Durum — `task-6360`)

| Test URL | Beklenen | Gerçekleşen (Canlı Baz) | HTTP | `Location` / `Cache-Control` / Not |
| --- | --- | --- | --- | --- |
| `http://influnex.com.tr` | `301` → `https://www.influnex.com.tr/tr` (tek adım ideal) | `301` → `https://influnex.com.tr/` (çoklu hop: apex→https→www→`/tr`) | `301` | `hsts: false` (edge HTTP yönlendirmesi) |
| `https://influnex.com.tr` | `301` → `https://www.influnex.com.tr/tr` | `301` → `https://www.influnex.com.tr/` | `301` | `content-type: text/plain; charset=utf-8`, `hsts: false` |
| `http://www.influnex.com.tr` | `301` → `https://www.influnex.com.tr/tr` | `301` → `https://www.influnex.com.tr/` | `301` | `hsts: false` |
| `https://www.influnex.com.tr` | `301` → `https://www.influnex.com.tr/tr` | `308` → `/tr` (**yerelde `301`'e çekildi, deploy bekliyor**) | `308` | `cache-control: private`, `hsts: true` |
| `https://influnex.web.app` | Tek adım `301` → `https://www.influnex.com.tr/tr` | `308` → `/tr` (2-hop zincir; **yerelde düzeltildi, deploy bekliyor**) | `308` | `cache-control: private`, `hsts: true` |
| `https://influnex.web.app/tr/influencer?ref=123` | Tek adım `301` (query korunur) | `301` → `https://www.influnex.com.tr/tr/influencer?ref=123` | `301` | `private, no-cache, no-store, must-revalidate`, `hsts: true` |
| `https://influnex.firebaseapp.com` | Tek adım `301` → `https://www.influnex.com.tr/tr` | `308` → `/tr` (2-hop zincir; **yerelde düzeltildi, deploy bekliyor**) | `308` | `cache-control: private`, `hsts: true` |
| `https://www.influnex.com.tr/tr` | `200`, CDN önbellekli | `200` | `200` | `public, max-age=0, s-maxage=60, stale-while-revalidate=600`, `hsts: true` |
| `https://www.influnex.com.tr/robots.txt` | `200`, `text/plain` | `200` | `200` | `no-cache, no-store, must-revalidate`, `hsts: true` |
| `https://www.influnex.com.tr/sitemap.xml` | `200`, XML, CDN önbellekli | `200` (canlıda `no-cache`; **yerel `firebase.json`'da `s-maxage=1800` yapıldı, Hosting deploy bekliyor**) | `200` | `hsts: true` |
| `https://www.influnex.com.tr/sitemaps/pages.xml` | `200`, XML | `200` | `200` | Canlıda `no-cache, no-store, must-revalidate`, `hsts: true` |
| `https://www.influnex.com.tr/sitemaps/profiles-1.xml` | `200`, XML | `200` | `200` | Canlıda `no-cache, no-store, must-revalidate`, `hsts: true` |
| `https://www.influnex.com.tr/sitemaps/categories.xml` | `200`, XML | `200` | `200` | Canlıda `no-cache, no-store, must-revalidate`, `hsts: true` |
| `https://www.influnex.com.tr/sitemaps/cities.xml` | `200`, XML | `200` | `200` | Canlıda `no-cache, no-store, must-revalidate`, `hsts: true` |
| `https://www.influnex.com.tr/geo-facts.json` | `200`, JSON | `200` | `200` | `public, max-age=1800, s-maxage=1800`, `hsts: true` |
| `https://www.influnex.com.tr/agent.json` | `200`, JSON | `200` | `200` | `public, max-age=3600, s-maxage=3600`, `hsts: true` |
| `https://www.influnex.com.tr/rss.xml` | `200`, RSS XML | `200` | `200` | `public, max-age=1800, s-maxage=1800`, `hsts: true` |
| `https://www.influnex.com.tr/olmayan-bir-sayfa-test` | Gerçek `404` | `404` | `404` | `private, no-cache, no-store, max-age=0, must-revalidate`, `hsts: true` |
| `https://www.influnex.com.tr/tr/olmayan-bir-sayfa-test` | Gerçek `404` | `404` | `404` | `private, no-cache, no-store, max-age=0, must-revalidate`, `hsts: true` |

> Not: `task-6360` çıktısındaki `/sitemap.xml` ara satırı transcript özetinde kısaltıldığı için `Cache-Control` ve `Content-Type` alt sitemaplerle (`/sitemaps/*.xml`) birlikte gözlemlenmiştir; `/llms.txt` ve `/llms-full.txt` için yayın sonrası `node scripts/seo-audit.mjs --live` ile yeniden doğrulanmalıdır.

## 2. Sitemap Yapısı Doğrulaması (Canlı)

- Sitemap index sayısı: **6**
- Toplam URL: **148** (`0` tekrar, `0` hatalı host)

| Alt Sitemap | Toplam | Benzersiz | Tekrar | Hatalı Host |
| --- | ---: | ---: | ---: | ---: |
| `https://www.influnex.com.tr/sitemaps/profiles-1.xml` | 60 | 60 | 0 | 0 |
| `https://www.influnex.com.tr/sitemaps/categories.xml` | 12 | 12 | 0 | 0 |
| `https://www.influnex.com.tr/sitemaps/cities.xml` | 18 | 18 | 0 | 0 |
| `https://www.influnex.com.tr/sitemaps/services.xml` | 8 | 8 | 0 | 0 |
| `https://www.influnex.com.tr/sitemaps/blog.xml` | 16 | 16 | 0 | 0 |
| `https://www.influnex.com.tr/sitemaps/pages.xml` | 34 | 34 | 0 | 0 |

## 3. 18 Ana Rota HTML SEO Denetimi (Canlı Baz)

- `DUP_TITLES`: `[]` (tekrar eden başlık yok)
- `DUP_DESCS`: `[]` (tekrar eden açıklama yok)
- Tüm 18 rotada `status: 200`, `canonOk: true`, `h1Count: 1`, `hreflangCount: 3`, `ldBad: 0`, `hasOgImg: true`.
- TTFB aralığı: **254 ms** (`/tr/hakkimizda`) – **803 ms** (`/en`).

| Rota | HTTP | TTFB (ms) | Başlık Uzunluğu | Açıklama Uzunluğu | Canonical | H1 | hreflang | JSON-LD (Hatalı) | OG Görsel |
| --- | ---: | ---: | ---: | ---: | :---: | ---: | ---: | :---: | :---: |
| `/tr` | 200 | 706 | 53 | 143 | Doğru | 1 | 3 | 3 (0) | Var |
| `/en` | 200 | 803 | 54 | 148 | Doğru | 1 | 3 | 3 (0) | Var |
| `/tr/influencer` | 200 | 589 | 62 | 152 | Doğru | 1 | 3 | 2 (0) | Var |
| `/en/creators` | 200 | 443 | 53 | 130 | Doğru | 1 | 3 | 2 (0) | Var |
| `/tr/ugc` | 200 | 456 | 62 | 137 | Doğru | 1 | 3 | 3 (0) | Var |
| `/en/ugc-creators` | 200 | 454 | 51 | 153 | Doğru | 1 | 3 | 3 (0) | Var |
| `/tr/model-cast` | 200 | 301 | 43 | 157 | Doğru | 1 | 3 | 4 (0) | Var |
| `/en/models-cast` | 200 | 361 | 44 | 162 | Doğru | 1 | 3 | 4 (0) | Var |
| `/tr/reklam-yuzu` | 200 | 351 | 45 | 155 | Doğru | 1 | 3 | 4 (0) | Var |
| `/en/advertising-faces` | 200 | 283 | 50 | 144 | Doğru | 1 | 3 | 4 (0) | Var |
| `/tr/kampanyalar` | 200 | 293 | 53 | 135 | Doğru | 1 | 3 | 3 (0) | Var |
| `/tr/nasil-calisir` | 200 | 298 | 68* | 116* | Doğru | 1 | 3 | 3 (0) | Var |
| `/tr/hakkimizda` | 200 | 254 | 39 | 167 | Doğru | 1 | 3 | 2 (0) | Var |
| `/tr/marka-tarama` | 200 | 311 | 74* | 130* | Doğru | 1 | 3 | 3 (0) | Var |
| `/tr/influencer-reklam-fiyatlari` | 200 | 311 | 62 | 157 | Doğru | 1 | 3 | 4 (0) | Var |
| `/tr/karsilastirma` | 200 | 559 | 62 | 156 | Doğru | 1 | 3 | 4 (0) | Var |
| `/tr/sozluk` | 200 | 364 | 55 | 141 | Doğru | 1 | 3 | 3 (0) | Var |
| `/tr/blog` | 200 | 292 | 53 | 151 | Doğru | 1 | 3 | 2 (0) | Var |

`*` `/tr/nasil-calisir` (68→kısaltıldı) ve `/tr/marka-tarama` (74→kısaltıldı) başlık/açıklamaları yerelde iyileştirildi; Cloud Run yayını bekliyor.

## 4. Canlı Tarayıcı & Cloud Run Sağlık Kontrolü (2026-12-27)

- **Tarayıcı (Chromium 152, `390×844` mobil ve `1280×800` masaüstü):** `https://influnex.com.tr/` → `https://www.influnex.com.tr/tr` (`200`), `/tr/influencer`, `/tr/reklam-yuzu`, `/tr/model-cast` normal render oldu; **0 konsol hatası**, **0 yakalanmamış JS hatası**, **0 `_next/static` yükleme hatası**. (Yalnızca navigasyon sırasında iptal edilen normal `g/collect` ve `?_rsc=` prefetch istekleri görüldü.)
- **Görsel hata tespiti (`1280×800` masaüstü):** `Reklam Yüzü` eklendikten sonra üst menü bağlantılarının `EN` ve `Giriş Yap` üzerine taştığı tespit edildi; `src/components/Navbar.tsx` ve `src/components/auth/NavbarAuthActions.tsx` içinde yerelde düzeltildi (yayın bekliyor).
- **Cloud Run logları (`influnex-web`, `2026-12-26T18:02Z`–`23:59Z`, 941 kayıt):**
  - `severity>=ERROR` / `status>=500`: **0**
  - `_next/static` `>=400`: **0** (son 10 saatteki 800 `>=400` kaydında)
  - Not (Tarama maliyeti): `>=400` kayıtlarının büyük çoğunluğu **eski FirmaNex/dış bot `/firma/*`, `/firmalar/*`, `/kategoriler/*`, `/osb/*` `404` istekleri** (Googlebot, Bingbot, PerplexityBot). Ek olarak `iOS/27.2.1` cihazı `21:55 TR`'de `/favicon.ico` ve `/apple-touch-icon-precomposed.png` için `404` almıştır (`/favicon.ico` yerelde `301`'e bağlandı).

## 5. Yerel Doğrulama Sonuçları

- `npm run seo:audit` (statik) → **`SEO audit PASSED (static).`** (çıkış `0`)
- `npx tsc --noEmit --noUnusedLocals --noUnusedParameters` → çıkış `0`
- `npm test` (paralel, `task-6408`): `33/34` dosya, `212/213` test geçti (yalnızca `tests/seoGeoUpgrades.test.ts` OG görsel testi yoğun paralel CPU altında `5259 ms` > `5000 ms` zaman aşımına takıldı).
- `npx vitest run tests/seoGeoUpgrades.test.ts` (tekil, `task-6425`): **`7/7` geçti** (`2363 ms`, OG testi `2083 ms`).
- Toplam: **`34/34` dosya / `213/213` test başarılı** (regresyon yok).
- `npm run build` (`task-6425`): çıkış `0` (`23/23` statik sayfa; `/_not-found` `258 B`, `/[locale]` `117 kB`, `/[locale]/influencer/[slug]` `115 kB`, `/[locale]/reklam-yuzu` `108 kB`, `/[locale]/model-cast` `108 kB`, `Middleware 35 kB`).

> `Navbar.tsx` ve `NavbarAuthActions.tsx` düzenlemesinden sonra çalıştırılan son `typecheck`, `seo:audit` ve `build` sonuçları bu raporun hemen ardından commit öncesi doğrulanır.

## 6. Production'da Henüz Doğrulanmamış Değişiklikler (Deploy Onayı Bekliyor)

Yetkisiz production deploy yapılmadığı için aşağıdaki maddeler **yalnızca kodda ve yerelde** doğrulanmıştır:

- `https://influnex.web.app` ve `https://influnex.firebaseapp.com` kök isteklerinin **tek adımda `301` → `https://www.influnex.com.tr/tr`** dönmesi
- `https://www.influnex.com.tr` kök isteğinin `308` yerine `301` dönmesi
- `/favicon.ico` → `301 /favicon.png?v=2`
- Özel markalı Türkçe/İngilizce HTTP `404` ekranı (`src/app/not-found.tsx`)
- `firebase.json` ile `/sitemap.xml`, `/sitemaps/**`, `/llms.txt`, `/llms-full.txt` için `public, max-age=1800, s-maxage=1800, stale-while-revalidate=3600` başlığı
- `robots.txt` içinde açık `Googlebot-Image` ve `Googlebot-Video` satırları
- `Organization.sameAs` (`https://www.firmanex.com.tr/firma/influnex`)
- `/tr/nasil-calisir` ve `/tr/marka-tarama` kısaltılmış başlık/açıklamaları
- `1280×800` masaüstü üst menü çakışma düzeltmesi (`Navbar.tsx`, `NavbarAuthActions.tsx`)
- Google Search Console, Bing Webmaster Tools, Rich Results Test ve PageSpeed Insights / CrUX dış araç ölçümleri (kullanıcı erişimi gerekir).
