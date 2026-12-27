# InfluNex — Crawl Budget ve Google Cloud Maliyet Kontrolü (`SEO-CRAWL-COST.md`)

**GCP Projesi:** `karacateknik-b202f` (`01CDA7-A4AA8B-825195` faturalama hesabı)

## Uygulanan Maliyet ve Tarama Bütçesi Önlemleri
1. **Sitemap & GEO Önbelleği (`firebase.json` — deploy bekliyor):**
   - Önce: `no-cache, no-store, must-revalidate` (her crawler isteği Cloud Run + Firestore okuyordu).
   - Sonra: `public, max-age=1800, s-maxage=1800, stale-while-revalidate=3600`.
2. **Sunucu Bellek Önbelleği (`liveStore.ts`, `categoryPricing.ts` — canlıda):**
   - `influnex-db` koleksiyon ve normalize profil önbelleği `45 sn` → **`5 dk`** (`300_000 ms`). Her sunucu yazımında anında temizlenir.
3. **Public API CDN Önbelleği (`next.config.ts` — canlıda):**
   - `/api/v1/categories` (`s-maxage=3600`), `/api/v1/category-pricing` (`s-maxage=300`), `/api/v1/creators` (`s-maxage=300`), `/api/v1/campaigns` (`s-maxage=180`), `/api/v1/openapi` (`s-maxage=3600`).
4. **Cloud Run Ölçek Sınırı (`cloudbuild.yaml` — canlıda):**
   - `influnex-web`: `1 vCPU`, `512 MiB RAM`, `min-instances=0`, **`max-instances=2`**, `cpu-throttling=true`, `startup-cpu-boost=false`.
5. **Firebase Storage Çıkış Tasarrufu (`PortfolioVideoCard.tsx` — canlıda):**
   - Ziyaretçi/bot tıklamadan MP4 portfolyo videoları indirilmiyor (`5` → `0` erken istek).
6. **Artifact Registry Temizliği (canlıda):**
   - `adanahizlitaksi/tradecebrail` (`1,13 GB`) + bucket + 4 gizli anahtar silindi.
   - `karacateknik-b202f/influnex` deposu `keep-latest-2` + `delete-older-than-1d` (`dry-run` kapalı).
7. **Tarama Koruması:**
   - Filtreli URL'ler (`/tr/influencer?...`, `/tr/model-cast?...`) `noindex, follow` döndürür; kalite kapısını (`>= 3` gerçek profil) geçmeyen il/kategori kombinasyonları sitemap'e alınmaz.
   - `/favicon.ico` `404` yerine `301` (`immutable` 7 gün) olarak yanıtlanır (deploy bekliyor).

## Maliyet İzleme / Kalan Fırsatlar (Kullanıcı Onayı Gerektirir)
- `influnex-db` adlandırılmış Firestore veritabanı olduğu için **ilk okumadan/yazmadan itibaren ücretlidir** (ücretsiz kota sadece `(default)` DB'ye uygulanır).
- `karacateknik-b202f` ortak proje içindeki `firmanex` (`1,22 GB` AR imajı, `2 vCPU / 6 GiB RAM`) ve `ajansonline` (`928 MB` AR) ayrıca değerlendirilebilir.
- `BigQuery` bağlanacaksa yalnızca **Daily Export** seçilmeli; **Streaming Export** kapalı tutulmalıdır.
- Faturalama hesabındaki mevcut `500 TL` alarmının yanına düşük tutarlı (`25–50 TL`) erken uyarı alarmı önerilir.
