# InfluNex — REST API v1, CLI, MCP ve Firmanex Entegrasyonu (API.md)

## 1. REST API v1 Endpoint'leri

Tüm uç noktalar JSON döndürür, Zod ile doğrulanır ve `Cache-Control: no-store` başlığı taşır:

| Metod | Endpoint | Yetki | Açıklama |
|---|---|---|---|
| `GET` | `/api/v1/creators` | Public | Çoklu filtre (şehir, kategori, platform, bütçe, UGC, doğrulanmış) ve sıralama ile influencer listesi |
| `GET` | `/api/v1/creators/:id` | Public | Kullanıcı adı veya ID ile influencer profili, sosyal hesapları ve aktif hizmetleri |
| `GET` | `/api/v1/categories` | Public | 46 kategori ve SEO metadata listesi |
| `GET` | `/api/v1/category-pricing` | Public | Yönetici tanımlı kategori taban fiyatlarını (`influnex_platformSettings/category_pricing`) döner |
| `GET` / `POST` | `/api/v1/brand-offers` | Signed-in / Advertiser | Özel marka teklifleri (`influnex_brandOffers`). Yayıncılar teklifi yalnızca admin onayından sonra görür |
| `POST` | `/api/v1/brand-offers/:id/action` | Admin / Creator / Advertiser | `Marka → Admin Onayı → Yayıncı Onayı → PAYMENT_PENDING Sipariş (Peteks IBAN)` atomik geçişleri |
| `GET` / `POST` | `/api/v1/campaigns` | Public / Advertiser | Açık kampanyalar (`GET`), sahibin tüm kampanyaları (`GET ?mine=true`) ve ön ödemeli/ücretsiz kampanya oluşturma (`POST`) |
| `POST` | `/api/v1/campaigns/:id/funding` | Advertiser / Admin | Ön ödemeli kampanya havale bildirimi (`SUBMIT_FUNDING_REF`), mod geçişi (`SWITCH_TO_POSTPAID`, `UPGRADE_TO_PREPAID`), admin onay/ret ve kalan bütçe iade kapanışı |
| `GET` | `/api/v1/payments/bank-details` | Signed-in | Yapılandırılmışsa (`BANK_TRANSFER_LIVE_ENABLED=true`) şirket banka IBAN/unvan bilgilerini veya destek uyarısını döner |
| `POST` / `GET` | `/api/v1/payments/receipts` | Advertiser / Admin | Özel dekont yükleme (`POST`, PDF/JPG/PNG, 5 MB) ve sahibi/yönetici için dekont açma (`GET ?path=`) |
| `GET` / `POST` | `/api/v1/creators/payout-info` | Creator / Admin | Yayıncı gizli TR IBAN (mod-97 doğrulamalı) ve vergi/fatura statüsü (`INDIVIDUAL_WITHHOLDING` / `COMPANY_INVOICE`) yönetimi |
| `POST` / `DELETE` | `/api/v1/services` | Creator / Admin | Yayıncı hizmet paketi ekleme/silme, en düşük başlangıç fiyatını (`startingPriceMinorUnits`) otomatik güncelleme ve canlı vitrin önbelleğini temizleme |
| `POST` | `/api/v1/advertisers/me` | Advertiser / Admin | Marka sahibinin gizli telefon ve firma iletişim bilgilerini kaydetme (`influnex_advertiserProfiles` / `influnex_users`) |
| `POST` | `/api/v1/proposals` | Creator | Kampanyaya fiyat (kuruş), teslim süresi ve açıklama ile teklif verme. Teklif, yayıncının onaylı profilindeki kullanıcı adıyla imzalanır; istemcinin gönderdiği ad kullanılmaz |
| `POST` | `/api/v1/orders` | Advertiser | Doğrudan hizmet satın alma veya teklif kabulü ile sipariş oluşturma. Kod Firestore sayacından gelir (`INF-YYYY-XXXXXX`). Doğrudan paket siparişleri kategori taban fiyatı (`bypassCache: true`) ve yayıncıya özel komisyon oranı (`0..1500 bps`) ile doğrulanır. `PREPAID` kampanya tekliflerinde kalan bütçeyi atomik düşüp doğrudan `PAID` alt sipariş açar |
| `GET` | `/api/v1/orders/:id` | Participant / Admin | Sipariş detayı, %15 komisyon / %85 hakediş dökümü ve state machine geçmişi |
| `POST` | `/api/v1/orders/:id` | Participant / Admin | Yetkili state machine geçişi (ödeme bildirimi, ödeme onayı, içerik teslimi, revizyon, tamamlama, hakediş) |
| `POST` | `/api/v1/orders/user-action` | Participant / Admin | `SUBMIT_BANK_REF`: marka, ödenmemiş siparişe banka işlem referansı ve dekont dosyası bildirir. `SUBMIT_CREATOR_DELIVERY`: yayıncı, onaylanmış içeriğin canlı bağlantısını bildirir (`PUBLISHED`); siparişi marka veya yönetici tamamlar |
| `GET` / `POST` | `/api/v1/admin/workspace` | Admin | Yönetim paneli verisi ve işlemleri. Elle girilen sipariş kaydının kodunu sunucu verir ve durum yalnızca bir sonraki adıma ilerler; `DELETE_ORDER` ödenmemiş siparişi iptal eder, kaydı silmez |
| `POST` | `/api/auth/profile` | Oturum sahibi | Rol ve hesap eşitleme; yayıncı için başlangıç profilini oluşturur |
| `POST` | `/api/v1/recommendations` | Public / Advertiser | Doğal dil sorgusuyla gerçek platform verileri üzerinden açıklamalı AI influencer önerisi |
| `POST` | `/api/v1/campaigns/ai-draft` | Advertiser | SSRF korumalı marka URL ve bütçe analiziyle AI kampanya taslağı oluşturma |
| `GET` | `/api/v1/openapi` | Public | OpenAPI 3.1.0 JSON spesifikasyonu |
| `POST` | `/api/v1/firmanex/webhook` | Signed Partner | Firmanex işletmelerinin kullanıcı onaylı kampanya ve hesap bağlantısı |

### Yazma uçlarının ortak davranışı

- Kimlik, `Authorization: Bearer <Firebase ID token>` ile doğrulanır. Hız sınırı hem ağ adresine hem doğrulanmış hesaba uygulanır.
- `409`: istek, kaydın şu anki durumuyla çelişiyor (sipariş başka bir işlemle değişmiş, teklif zaten kabul edilmiş, banka referansı başka siparişte kullanılmış, adım atlanmak isteniyor).
- `503`: Firestore yazımı başarısız oldu ve hiçbir şey kaydedilmedi; istek aynen tekrarlanabilir. Yazılamayan bir işlem için `2xx` dönülmez.
- Başarılı her yazma `influnex_adminAuditLogs` koleksiyonuna kaydedilir.

## 2. Gelecek CLI ve MCP Araç Eşlemesi

REST API v1 doğrudan şu MCP araçlarını besleyecek şekilde tasarlanmıştır:
- `search_creators` -> `GET /api/v1/creators`
- `get_creator_profile` -> `GET /api/v1/creators/:id`
- `list_services` -> `GET /api/v1/creators/:id` (`services`)
- `recommend_creators` -> `POST /api/v1/recommendations`
- `list_campaigns` -> `GET /api/v1/campaigns`
- `create_campaign_draft` -> `POST /api/v1/campaigns/ai-draft`
- `get_order_status` -> `GET /api/v1/orders/:id`
