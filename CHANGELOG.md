# Changelog (CHANGELOG.md)

## [1.2.0] - 2026-12-09

### Added
- **Ön Ödemeli Kampanya Bütçesi & Çoklu Dağıtım (`PREPAID`):** Reklamverenler nakit kampanyaları `CMP-YYYY-XXXXXX` koduyla peşin fonlamalı (`PAYMENT_PENDING` → `PAYMENT_REVIEW` → `FUNDED`) veya beklemeden ücretsiz (`POSTPAID_PER_ORDER`) açabiliyor; fonlanmış kampanyalar vitrinde **"Bütçesi Garantili"** rozetiyle öne çıkıyor, teklif onaylandıkça ana bütçeden atomik olarak düşülüp doğrudan `PAID` alt siparişler oluşuyor ve kampanya kapandığında kullanılmayan tutar site içi cüzdana dönüşmeden gönderici IBAN'a iade ediliyor.
- **Şirket Havale Talimatı & Yayıncı IBAN Yönetimi:** `GET /api/v1/payments/bank-details` yalnızca `BANK_TRANSFER_LIVE_ENABLED=true` ve geçerli şirket bilgileri varken IBAN gösteriyor. `GET`/`POST /api/v1/creators/payout-info` TR IBAN Mod-97 doğrulaması ve `193 GVK 20/B İstisna` / `Şirket Faturası` seçimini yalnızca `influnex_privateCreatorProfiles` içinde saklıyor ve Süperadmin hakediş ekranında gösteriyor.

## [1.1.0] - 2026-12-09

### Fixed
- **Sipariş bütünlüğü:** Firestore'a yazılamayan sipariş artık başarılı sayılmıyor (`503`). Durum geçişleri koşullu ve tek işlemde yazılıyor; aynı defter kaydı iki kez yazılamıyor. Sipariş kodu her zaman Firestore sayacından geliyor.
- **Yetkisiz durum değişikliği:** Yayıncı ödenmemiş siparişi tamamlayamıyor, marka ödenmiş siparişi ödeme aşamasına geri çekemiyor. Aynı teklif iki kez siparişe dönüşemiyor.
- **Yönetim paneli:** Elle girilen sipariş kaydının kodunu sunucu veriyor ve durum yalnızca sırayla ilerliyor. Sipariş silme iptal kaydına dönüştü. Üye silme Auth hesabını, profili ve paketleri de kaldırıyor. Kampanya düzenlemek sahibini, yayıncı düzenlemek yayıncının kendi verisini değiştirmiyor. Sunucunun reddettiği işlem panelde kaydedilmiş gibi görünmüyor.
- **Gerçek veri:** Paketle gelen örnek katalog listelenmiyor, profil sayfası olarak açılmıyor ve sipariş edilemiyor. Site haritası, sayfaların kullandığı gerçek profil sayılarını kullanıyor. Uydurma varsayılanlar (etkileşim oranı, fiyat, bütçe, şehir, kategori, kitle özeti, doğrulama rozeti, banka referansı) kaldırıldı.
- **Güvenlik:** JSON-LD içindeki kullanıcı metni kaçışlanıyor. Herkese açık profil belgesine istemciden yazılamıyor. Hız sınırı doğrulanmış hesaba göre de uygulanıyor. Denetim kaydı Firestore'a yazılıyor. Hoş geldin e-postası yalnızca doğrulanmış adrese gidiyor.
- **Paket & silme bütünlüğü:** Yayıncı hizmet paketi ekleme/silme işlemleri `/api/v1/services` üzerinden sunucu doğrulamasıyla taşındı ve profilin başlangıç paket fiyatı (`startingPriceMinorUnits`) anında eşitleniyor. Üye/yayıncı silmede süper yönetici koruması, bekleyen tekliflerin kapatılması ve reklamveren iletişim profillerinin temizlenmesi eklendi; tüm reklamveren iletişim yazmaları kalıcı denetim kaydına (`influnex_adminAuditLogs`) bağlandı.

### Changed
- `zod` 4.6.7 sürümüne yükseltildi; `postcss` ve `@grpc/grpc-js` yamalı sürümlere sabitlendi. CI, üretim bağımlılıklarındaki yüksek açıklarda duruyor ve Playwright testlerini çalıştırıyor.

## [1.0.0] - 2026-11-25

### Added
- **Veri İzolasyonu (`karacateknik-b202f` / `influnex`):** Named Firestore DB (`influnex-db`), koleksiyon ön eki (`influnex_`), belge bazlı `tenantId: "influnex"`, fiziksel `publicCreatorProfiles` / `privateCreatorProfiles` ayrımı ve `/influnex/...` Storage yolu izolasyonu.
- **Değiştirilemez İş Modeli:** Ücretsiz reklamveren ve influencer üyeliği; yalnızca tamamlanan iş birliklerinden %15 (`1500 BPS`) komisyon ve %85 (`8500 BPS`) influencer hakedişi hesaplayan kuruş (`minorUnits`) tabanlı backend muhasebe motoru.
- **Sipariş State Machine & Havale/EFT/FAST:** 15 durumlu backend yetkilendirmeli sipariş yaşam döngüsü, PDF/JPG/PNG magic-byte doğrulamalı dekont yükleme, mükerrer banka işlem referansı engelleme ve Ticaret Bakanlığı `#reklam` / `#işbirliği` kontrolü.
- **SEO & GEO Master Altyapısı:** TR/EN çok dilli App Router, merkezi route registry, Index Quality Gate (minimum 3 onaylı profil eşiği), `/sitemap.xml` ve 6 alt sitemap, dinamik `/robots.txt`, `/llms.txt`, Schema.org JSON-LD ve SEO/GEO Admin Merkezi.
- **AI & REST API v1:** Doğal dilde gerçek veri tabanlı influencer önerisi (`POST /api/v1/recommendations`), SSRF korumalı kampanya taslağı hazırlayıcı (`POST /api/v1/campaigns/ai-draft`), OpenAPI 3.1 dokümantasyonu ve Firmanex entegrasyon kancaları.
