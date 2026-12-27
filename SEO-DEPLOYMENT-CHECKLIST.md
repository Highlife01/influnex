# InfluNex — SEO/GEO Yayın Kontrol Listesi (`SEO-DEPLOYMENT-CHECKLIST.md`)

> Bu denetim turunda **yetkisiz production deploy yapılmamıştır**. Aşağıdaki adımları onayınızla uygulayabilirsiniz.

## 1. Yayın Öncesi Doğrulama (Yerelde Yapıldı)
- [x] `npm run seo:audit` (statik)
- [x] `npx tsc --noEmit --noUnusedLocals --noUnusedParameters`
- [x] `npm test` (sonuç: `SEO-TEST-RESULTS.md`)
- [x] `npm run build` (sonuç: `SEO-TEST-RESULTS.md`)
- [x] `git push origin main` (`main` push Cloud Run'ı tetiklemez)

## 2. Production Deploy Adımları (Onayınız Gerekli)
1. Çalışan başka Cloud Build olmadığını kontrol edin:
   ```powershell
   gcloud builds list --project karacateknik-b202f --ongoing
   ```
2. Cloud Run (`influnex-web`) yayını (`src/middleware.ts`, `next.config.ts`, `not-found.tsx`, `favicon.ico`, `robots.txt`, `seoConfig.ts`, `jsonLd.ts`, başlık güncellemeleri için):
   ```powershell
   gcloud builds submit --config cloudbuild.yaml --project karacateknik-b202f .
   ```
3. Firebase Hosting başlık güncellemesi (`firebase.json` sitemap ve `llms*.txt` `s-maxage=1800` önbelleği için):
   ```powershell
   firebase deploy --only hosting --project karacateknik-b202f
   ```
4. Trafiğin yeni revizyonda `%100` olduğunu doğrulayın:
   ```powershell
   gcloud run services describe influnex-web --region us-central1 --project karacateknik-b202f --format="value(status.traffic)"
   ```

## 3. Yayın Sonrası Canlı Doğrulama
```powershell
node scripts/seo-audit.mjs --live
```
- `https://influnex.web.app` → **tek adım `301` → `https://www.influnex.com.tr/tr`**
- `https://influnex.firebaseapp.com` → **tek adım `301` → `https://www.influnex.com.tr/tr`**
- `https://www.influnex.com.tr/favicon.ico` → `301 /favicon.png?v=2`
- `https://www.influnex.com.tr/olmayan-bir-sayfa-test` → `404` (markalı Türkçe 404 ekranı)
- `https://www.influnex.com.tr/sitemap.xml` ve `/sitemaps/pages.xml` → `Cache-Control: public, max-age=1800, s-maxage=1800, stale-while-revalidate=3600`

## 4. Kullanıcı Erişimi Gerektiren Dış Servis İşlemleri
- **Google Search Console:** `/sitemap.xml` yeniden gönderimi, eski `robots.txt` engelli / `noindex` uyarılarının yeniden doğrulanması, URL İnceleme ile `/tr`, `/tr/model-cast`, `/tr/reklam-yuzu` testi.
- **Bing Webmaster Tools:** `/sitemap.xml` gönderimi ve IndexNow doğrulaması.
- **Google Rich Results Test & Schema.org Validator:** `/tr`, `/tr/influencer/guldkoc`, `/tr/model-cast` canlı URL testi.
- **PageSpeed Insights / CrUX:** Mobil ve masaüstü gerçek kullanıcı CWV (`LCP`, `INP`, `CLS`) takibi.
- **DNS / Edge (Opsiyonel):** `http://influnex.com.tr` isteğinin edge'de tek hopta `https://www.influnex.com.tr/tr` dönmesi istenirse Cloudflare Proxy / Redirect Rule değerlendirilmesi.
- **Kurumsal Sosyal Hesaplar:** Gerçek Instagram / YouTube / TikTok / LinkedIn hesapları oluşturulduğunda `src/lib/seo/seoConfig.ts` içindeki `verifiedSameAs` dizisine eklenmesi.
