# InfluNex — SEO/GEO Değişiklik Günlüğü (`SEO-CHANGELOG.md`)

## 2026-12-27 (Bu Denetim Turu — Yerelde Doğrulandı, Deploy Bekliyor)

### Eklenen Dosyalar
- `src/lib/seo/seoConfig.ts` — Merkezi SEO sabitleri (`canonicalHost`, `siteBaseUrl`, `brandName`, `legalName`, varsayılan TR/EN başlık/açıklama, `verifiedSameAs`, `alternateProductionHosts`).
- `src/app/not-found.tsx` — Özel markalı HTTP `404` sayfası (`noindex, follow`, Türkçe/İngilizce gezinme linkleri).
- `src/app/favicon.ico/route.ts` — `/favicon.ico` → `/favicon.png?v=2` kalıcı `301` yönlendirme (`immutable` önbellek).
- `scripts/seo-audit.mjs` — Çevrimdışı (CI) ve `--live` modlu otomatik SEO/GEO doğrulama betiği.
- 10 teslim raporu: `SEO-AUDIT.md`, `SEO-CHANGELOG.md`, `SEO-REDIRECTS.md`, `SEO-KEYWORD-MAP.md`, `SEO-CONTENT-PLAN.md`, `SEO-GEO-REPORT.md`, `SEO-PERFORMANCE.md`, `SEO-CRAWL-COST.md`, `SEO-DEPLOYMENT-CHECKLIST.md`, `SEO-TEST-RESULTS.md`.

### Güncellenen Dosyalar
- `src/middleware.ts` — `/` → `/tr` yönlendirmesi `301` olarak middleware içine alındı; `influnex.web.app/`, `influnex.firebaseapp.com/`, `influnex.com.tr/` kök istekleri artık `308 /tr` → `301 www` zinciri yerine tek adımda `301 https://www.influnex.com.tr/tr` döner (query parametreleri korunur).
- `next.config.ts` — Statik `/` → `/tr` `308` redirect kaldırıldı (yönlendirme merkezi olarak `src/middleware.ts`'de).
- `src/app/layout.tsx` — Satır içi `window.location.replace` JS yönlendirmesi kaldırıldı; `metadataBase`, `title.default`, `description` ve `applicationName` artık `SEO_CONFIG` üzerinden okunuyor.
- `src/lib/seo/routeRegistry.ts` — `SITE_BASE_URL` ve varsayılan OG görsel yolu `SEO_CONFIG`'e bağlandı.
- `src/lib/seo/jsonLd.ts` — `Organization` şemasına `SEO_CONFIG.logoPath` ve doğrulanmış `sameAs: ["https://www.firmanex.com.tr/firma/influnex"]` eklendi.
- `firebase.json` — `/sitemap.xml`, `/sitemaps/**`, `/llms.txt` ve `/llms-full.txt` için `no-cache, no-store, must-revalidate` yerine `public, max-age=1800, s-maxage=1800, stale-while-revalidate=3600` ayarlandı.
- `src/app/robots.txt/route.ts` — `Googlebot-Image` ve `Googlebot-Video` kullanıcı aracıları açıkça eklendi.
- `src/app/[locale]/nasil-calisir/page.tsx` — TR başlık `68` → editoryal `50–60` hedefine indirildi; açıklama zenginleştirildi.
- `src/app/[locale]/marka-tarama/page.tsx` — TR başlık `74` → editoryal `50–60` hedefine indirildi; açıklama zenginleştirildi.
- `package.json` — `"seo:audit": "node scripts/seo-audit.mjs"` eklendi.
- `.github/workflows/ci-cd.yml` — `Static SEO & GEO Policy Audit` adımı eklendi.
- `tests/seoGeoUpgrades.test.ts` — Alternatif host kök `/` ve kanonik `/` tek adımlı `301` testleri eklendi.
- `src/components/Navbar.tsx` ve `src/components/auth/NavbarAuthActions.tsx` — Canlı `1280×800` masaüstü denetiminde tespit edilen üst menü çakışması giderildi (kompakt etiket/boşluk, mobil menüye `Fiyatlar`, süperadmin e-posta parantezi `2xl:inline`).
- `src/middleware.ts` — Alakasız B2B dizin ön ekleri (`/firma/*`, `/firmalar/*`, `/tedarikciler/*`, `/osb/*`, `/kategoriler/*`) için SSR açmadan önbellekli HTTP `410 Gone` (`s-maxage=86400`) ve Safari `/apple-touch-icon-precomposed.png` için `301 /apple-touch-icon.png?v=2` eklendi.

## Önceki Yakın Dönem SEO/GEO/Performans Sürümleri (Canlıda)
- `7904cc9` — Footer'a doğrulanmış FirmaNex rozeti eklendi ve CSP `img-src` güncellendi (`influnex-web-00088-m56`).
- `c460d59` — `/tr/reklam-yuzu` & `/en/advertising-faces` bölümü ve arama/GEO keşif dosyaları güncellendi.
- `2844cfb` / `8a21765` — `/tr/model-cast` & `/en/models-cast` bölümü, 3 yeni kategori (`49`), sitemap ve `xl` navbar eşiği eklendi.
- `22e6b22` — Auth/Firestore SDK ayrıştırması, `next/dynamic` panel bölme, `liveStore` normalizasyon önbelleği, lazy görseller.
- `a00c2b4` — `/tr/influencer` birleşik filtreler (filtrelenmiş sayfalar `noindex, follow`), public API CDN önbelleği, `max-instances=2`.
- `2aa98e1` — Tıklanınca oynatılan `PortfolioVideoCard` ve `CreatorMediaKitBar` (PDF Medya Kiti).
