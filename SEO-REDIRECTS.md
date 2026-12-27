# InfluNex — Yönlendirme (301/308) Mimarisi ve Doğrulama (`SEO-REDIRECTS.md`)

**Ana Kanonik Origin:** `https://www.influnex.com.tr`

## Canlı Mevcut Durum vs Kod Düzeltmesi

| Kaynak URL | Canlı Ölçülen Durum (Deploy Öncesi) | Hedef (`Location`) | Beklenen (Deploy Sonrası) | Açıklama |
| --- | --- | --- | --- | --- |
| `http://influnex.com.tr` | `301` | `https://influnex.com.tr/` → `301 https://www.influnex.com.tr/` → `308 /tr` | Edge HTTPS + `301 https://www.influnex.com.tr/tr` | HTTP→HTTPS Firebase Hosting kenar katmanında gerçekleşir; uygulama tarafı kök yolu tek `301`'e indirir. |
| `https://influnex.com.tr` | `301` | `https://www.influnex.com.tr/` → `308 /tr` | `301 https://www.influnex.com.tr/tr` | Kök zinciri `middleware.ts` ile kısaltıldı. |
| `http://www.influnex.com.tr` | `301` | `https://www.influnex.com.tr/` → `308 /tr` | `301 https://www.influnex.com.tr/tr` | Tek adım HTTPS + tek adım `/tr`. |
| `https://www.influnex.com.tr` | `308` | `/tr` | `301 https://www.influnex.com.tr/tr` | `next.config.ts` `redirects()` yerine `middleware.ts` `301`. |
| `https://influnex.web.app` | `308` *(2-hop zincir!)* | `/tr` → `301 https://www.influnex.com.tr/tr` | **`301 https://www.influnex.com.tr/tr`** *(1-hop)* | Kritik P0 düzeltmesi — birim testi eklendi. |
| `https://influnex.web.app/tr/influencer?ref=123` | `301` *(1-hop)* | `https://www.influnex.com.tr/tr/influencer?ref=123` | `301 https://www.influnex.com.tr/tr/influencer?ref=123` | Query parametreleri korunuyor. |
| `https://influnex.firebaseapp.com` | `308` *(2-hop zincir!)* | `/tr` → `301 https://www.influnex.com.tr/tr` | **`301 https://www.influnex.com.tr/tr`** *(1-hop)* | Kritik P0 düzeltmesi. |
| `https://influnex-web-*.us-central1.run.app/*` | `200` + `X-Robots-Tag: noindex, nofollow` | — | `200` + `X-Robots-Tag: noindex, nofollow` | Doğrudan backend erişimi indekslenmez; Firebase Hosting proxy'sinde başlık eklenmez. |
| `/favicon.ico` | `404` | — | `301 https://www.influnex.com.tr/favicon.png?v=2` | Log gürültüsünü önler (`immutable` 7 gün). |
| Eski yayıncı kullanıcı adları (`previousUsernames`) | `301` | `/tr/influencer/<güncel>` | `301` | `resolveLiveCreatorByUsername` içinde dinamik korunuyor. |

## Kullanılmayan Alternatif Hostingler
- Projede `vercel.json` veya `netlify.toml` bulunmamaktadır (Vercel / Netlify hostingi kullanılmamaktadır).
- JavaScript yönlendirmesi (`window.location.replace`) `src/app/layout.tsx` dosyasından tamamen kaldırılmıştır.
- Meta refresh etiketi bulunmamaktadır.

## Altyapı Sınırı (Opsiyonel Cloudflare Edge İyileştirmesi)
`http://influnex.com.tr` isteğinin tek TCP bağlantısında `https://www.influnex.com.tr/tr` döndürmesi Firebase Hosting kenar yapılandırmasında doğrudan ayarlanamaz. İleride gerekirse Cloudflare Proxy + tek Redirect Rule ile HTTP→HTTPS+WWW+`/tr` tamamen edge'de tek `301` olarak çözülebilir. *(Yetkisiz DNS değişikliği yapılmamıştır.)*
