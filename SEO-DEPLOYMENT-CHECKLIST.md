# InfluNex — SEO/GEO Yayın Kontrol Listesi (`SEO-DEPLOYMENT-CHECKLIST.md`)

> Bu denetim turunda **yetkisiz production deploy yapılmamıştır**. Aşağıdaki adımları onayınızla uygulayabilirsiniz.

## 1. Yayın Öncesi Doğrulama (Yerelde Yapıldı)
- [x] `npm run seo:audit` (statik)
- [x] `npx tsc --noEmit --noUnusedLocals --noUnusedParameters`
- [x] `npm test` (sonuç: `SEO-TEST-RESULTS.md`)
- [x] `npm run build` (sonuç: `SEO-TEST-RESULTS.md`)
- [x] `git push origin main` (`main` push Cloud Run'ı tetiklemez)

## 2. Production Deploy Adımları (Tamamlandı — 2026-12-27)
- [x] Çalışan başka Cloud Build olmadığını kontrol et (`Listed 0 items.`)
- [x] Cloud Run (`influnex-web`) yayını tamamlandı: Cloud Build `4bfbc302-12f5-485e-ab5b-beba3b31763d` → **`influnex-web-00089-rqx`** (`100%` trafik, commit `55e68f6`)
- [x] Firebase Hosting başlık güncellemesi tamamlandı (`firebase deploy --only hosting --project karacateknik-b202f` → son 5 sürüm korundu, 1 eski sürüm temizlendi)
- [x] Ortam değişkenleri doğrulandı (`INDEXNOW_KEY`, `BANK_TRANSFER_LIVE_ENABLED`, `COMPANY_LEGAL_TITLE`, `COMPANY_BANK_NAME`, `COMPANY_BANK_IBAN` korunmuş)

## 3. Yayın Sonrası Canlı Doğrulama (Tamamlandı)
- [x] `node scripts/seo-audit.mjs --live` → `SEO audit PASSED (static + live).`
- [x] `https://www.influnex.com.tr` → tek adım `301` → `https://www.influnex.com.tr/tr`
- [x] `https://influnex.web.app` ve `https://influnex.web.app/?ref=123` → tek adım `301` → `https://www.influnex.com.tr/tr` (query korunur)
- [x] `https://influnex.firebaseapp.com` → tek adım `301` → `https://www.influnex.com.tr/tr`
- [x] `https://www.influnex.com.tr/favicon.ico` → `301 /favicon.png?v=2`
- [x] `https://www.influnex.com.tr/apple-touch-icon-precomposed.png` → `301 /apple-touch-icon.png?v=2`
- [x] `/firma/iveco`, `/firmalar/bursa/osmangazi`, `/kategoriler/insaat-ve-yapi-sektoru` → önbellekli `410 Gone` (`s-maxage=86400`, `noindex, nofollow`)
- [x] `https://www.influnex.com.tr/olmayan-bir-sayfa-test` → `404` (markalı Türkçe 404 HTML doğrulandı)
- [x] `/sitemap.xml`, `/sitemaps/pages.xml`, `/llms.txt`, `/llms-full.txt` → `200`, `Cache-Control: public, max-age=1800, s-maxage=1800, stale-while-revalidate=3600`
- [ ] `1280×800` masaüstü üst menü düzeltmesinin canlı ekran görüntüsüyle görsel kontrolü (IDE tarayıcı penceresi bağlı olmadığı için manuel kontrol veya yeniden bağlantı gerekir)

## 4. Kullanıcı Erişimi Gerektiren Dış Servis İşlemleri
- **Google Search Console:** `/sitemap.xml` yeniden gönderimi, eski `robots.txt` engelli / `noindex` uyarılarının yeniden doğrulanması, URL İnceleme ile `/tr`, `/tr/model-cast`, `/tr/reklam-yuzu` testi.
- **Bing Webmaster Tools:** `/sitemap.xml` gönderimi ve IndexNow doğrulaması.
- **Google Rich Results Test & Schema.org Validator:** `/tr`, `/tr/influencer/guldkoc`, `/tr/model-cast` canlı URL testi.
- **PageSpeed Insights / CrUX:** Mobil ve masaüstü gerçek kullanıcı CWV (`LCP`, `INP`, `CLS`) takibi.
- **DNS / Edge (Opsiyonel):** `http://influnex.com.tr` isteğinin edge'de tek hopta `https://www.influnex.com.tr/tr` dönmesi istenirse Cloudflare Proxy / Redirect Rule değerlendirilmesi.
- **Kurumsal Sosyal Hesaplar:** Gerçek Instagram / YouTube / TikTok / LinkedIn hesapları oluşturulduğunda `src/lib/seo/seoConfig.ts` içindeki `verifiedSameAs` dizisine eklenmesi.
