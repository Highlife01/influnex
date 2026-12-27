# InfluNex — GEO (Generative Engine Optimization) ve AEO Raporu (`SEO-GEO-REPORT.md`)

> `llms.txt` ve `llms-full.txt` deneysel keşif dosyalarıdır; standart teknik SEO'nun yerine geçmez ve yapay zekâ kaynak gösterimi garantisi verilmez.

## Mevcut GEO / AEO Altyapısı (Canlıda Doğrulanan)
- **`/llms.txt` (`200`, `text/markdown; charset=utf-8`):** İşletme özeti, `%85` yayıncı payı modeli, ana kategoriler, `/tr/ugc`, `/tr/model-cast`, `/tr/reklam-yuzu` ve iletişim kanalları.
- **`/llms-full.txt` (`200`, `text/markdown; charset=utf-8`):** Detaylı bilgi tabanı ve makine okunur bağlantılar.
- **`/geo-facts.json` (`200`, `application/json`, `s-maxage=1800`):** Yapılandırılmış platform gerçekleri ve canlı istatistikler.
- **`/agent.json` & `/.well-known/agent.json` (`200`, `s-maxage=3600`):** Ajan keşif kartı.
- **`/rss.xml` (`200`, `s-maxage=1800`):** Güncel blog/içerik akışı.
- **`/api/v1/openapi` (`200`, `s-maxage=3600`):** API şeması.
- **`robots.txt` Yapay Zekâ Bot Ayrımı:**
  - **Canlı arama & alıntılama botları (İzinli):** `OAI-SearchBot`, `ChatGPT-User`, `PerplexityBot`, `Claude-SearchBot`, `Claude-User`, `Applebot` (`ALLOW_AI_SEARCH_BOTS !== "false"`).
  - **Model eğitim botları (Ayrı kontrol):** `GPTBot`, `Google-Extended`, `ClaudeBot`, `CCBot`, `Applebot-Extended`, `Bytespider` (varsayılan `Disallow: /`, `ALLOW_AI_TRAINING_BOTS=true` ile açılabilir).
- **Schema.org / Entity Bağlantısı:**
  - `Organization` (`@id: https://www.influnex.com.tr/#organization`) + `WebSite` (`SearchAction`) + `Speakable` + `CollectionPage` + `ProfilePage` + `VideoObject` + `FAQPage` + `HowTo` + `BreadcrumbList`.
  - **Bu turda eklendi:** `Organization.sameAs` → `["https://www.firmanex.com.tr/firma/influnex"]` (doğrulanmış harici firma kaydı).

## Tespit Edilen ve İyileştirilen GEO Noktaları
1. **`llms.txt` / `llms-full.txt` önbelleği:** `firebase.json` `no-store` kaldırılarak `s-maxage=1800, stale-while-revalidate=3600` tanımlandı (yapay zekâ botları daha hızlı yanıt alır ve Firestore maliyeti düşer).
2. **Kurumsal Varlık Tutarlılığı:** `src/lib/seo/seoConfig.ts` ile tüm SEO/GEO dosyaları tek merkezden yönetilmeye başlandı.
3. **Alıntılanabilirlik İçin Kalan Adımlar (P2/P3):**
   - Onaylı gerçek yayıncı, model ve reklam yüzü profil sayısını artırmak (boş kategoriler şu an doğru biçimde `noindex` kalıyor).
   - Her yeni blog yazısına 40–60 kelimelik `.geo-answer` özet bloğu ve yazar/güncelleme tarihi eklemek.
   - Gerçek doğrulanmış işletme sosyal hesapları açıldıkça `SEO_CONFIG.verifiedSameAs` listesine eklemek.
